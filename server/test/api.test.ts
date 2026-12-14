/**
 * End-to-end API tests. They run the real setup scripts and HTTP server against a temporary
 * in-memory PostgreSQL (PGlite), so no Neon account is needed and no real data is touched.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { SMTPServer } from 'smtp-server';

const DB_PORT = 54329;
const SMTP_PORT = 54331;
const SUPPORT = 'support@example.org';
const ORIGIN = 'http://localhost:5173';
const ADMIN = { email: 'admin@example.org', password: 'test-password-123' };

// Set before anything loads the configuration. A pool of one also proves that no transaction
// waits for a second connection.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
  DB_POOL_MAX: '1',
  WEB_ORIGINS: ORIGIN,
  ADMIN_PASSWORD: ADMIN.password,
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String(SMTP_PORT),
  EMAIL_FROM: 'ICF <noreply@example.org>',
  SUPPORT_EMAIL: SUPPORT,
});

const serverDir = fileURLToPath(new URL('..', import.meta.url));
const script = async (name: string, ...args: string[]) =>
  (await promisify(execFile)(process.execPath, ['--import', 'tsx', `scripts/${name}.ts`, ...args], { cwd: serverDir })).stdout;

const db = new PGlite();
const dbServer = new PGLiteSocketServer({ db, port: DB_PORT, host: '127.0.0.1' });
/** Receives the emails the API sends during the tests. */
const inbox: { to: string; raw: string }[] = [];
const smtp = new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS'],
  onData(stream, session, done) {
    let raw = '';
    stream.on('data', (part: Buffer) => (raw += part));
    const to = session.envelope.rcptTo.map((r) => r.address).join();
    // Join lines that were wrapped for transport (quoted-printable).
    stream.on('end', () => (inbox.push({ to, raw: raw.replace(/=\r\n/g, '').replace(/=3D/g, '=') }), done()));
  },
});
/** Waits for at least `count` emails to one address, and returns them. */
async function mailTo(address: string, count: number) {
  const mails = () => inbox.filter((m) => m.to === address).map((m) => m.raw);
  for (let i = 0; i < 100 && mails().length < count; i++) await new Promise((r) => setTimeout(r, 50));
  return mails();
}
let base = '';
let cookie = '';
let stop = async () => {};

type Reply = { status: number; body: any; headers: Headers };
async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { origin: ORIGIN, cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await res.text();
  return { status: res.status, body: raw ? JSON.parse(raw) : null, headers: res.headers };
}

const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

const conference = {
  title: 'International Conference on API Testing',
  acronym: 'ICAT-99',
  topicSlug: 'business-and-economics',
  countryCode: 'IN',
  city: 'Chennai',
  startDate: daysFromNow(60),
  endDate: daysFromNow(61),
  earlyDeadline: daysFromNow(-5),
  finalDeadline: daysFromNow(30),
  description: 'A conference used by the tests.',
  status: 'Published',
};

const registration = {
  fullName: 'Test Listener',
  email: 'listener@example.org',
  phoneCode: '+91',
  phone: '9876543210',
  country: 'India',
  institution: 'Example University',
  conferenceSlug: 'icat-99',
  category: 'Listener / Attendee',
  feePeriod: 'Standard',
  consent: true,
};

const paymentOf = async (reference: string) => (await call('GET', '/api/admin/payments?pageSize=200')).body.items.find((p: any) => p.regRef === reference);

before(async () => {
  await dbServer.start();
  await new Promise<void>((ready) => smtp.listen(SMTP_PORT, '127.0.0.1', ready));
  assert.match(await script('migrate'), /Applied: 001_initial_schema\.sql, 002_password_resets\.sql/);
  assert.match(await script('migrate'), /already up to date/);
  await script('seed', '--sample');
  await script('seed', '--sample');
  await script('create-admin', ADMIN.email, 'Test Admin');
  assert.match(await script('check-connection'), /Connected to/);

  const { app } = await import('../src/app.js');
  const { pool } = await import('../src/db/pool.js');
  const http = app.listen(0);
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  stop = async () => {
    http.closeAllConnections();
    http.close();
    await pool.end();
  };
});

after(async () => {
  await stop();
  await new Promise<void>((closed) => smtp.close(() => closed()));
  await dbServer.stop();
  await db.close();
});

test('health check reports the database', async () => {
  assert.deepEqual((await call('GET', '/api/health')).body, { status: 'ok', database: 'connected' });
});

test('public conference list matches the website filters and paging', async () => {
  const first = (await call('GET', '/api/conferences')).body;
  assert.equal(first.items[0].fees.length, 6, 'fees are listed with each conference');
  assert.ok(first.total > 8);
  assert.equal(first.items.length, 8);
  assert.equal(first.items[0].isSample, true);

  const india = (await call('GET', '/api/conferences?country=india&pageSize=50')).body;
  assert.ok(india.total > 0 && india.items.every((c: any) => c.countryCode === 'IN'));
  const europe = (await call('GET', '/api/conferences?continent=Europe&topic=physical-and-life-sciences')).body;
  assert.ok(europe.items.every((c: any) => c.topicSlug === 'physical-and-life-sciences'));
  assert.equal((await call('GET', '/api/conferences?keyword=%25')).body.total, 0, '% must not act as a wildcard');
  assert.equal((await call('GET', '/api/conferences?page=999')).body.page, first.totalPages);

  const facets = (await call('GET', '/api/conference-facets')).body;
  assert.equal(Object.values<number>(facets.topics).reduce((a, b) => a + b, 0), first.total);
  assert.equal((await call('GET', '/api/topics')).body.length, 10);
});

test('drafts are not public', async () => {
  assert.equal((await call('GET', '/api/conferences/iceds-27')).status, 404);
  const example = (await call('GET', '/api/conferences/icicgb-26')).body;
  assert.equal(example.fees.length, 6);
  assert.equal(example.content.highlights.items.length, 6);
  assert.match(example.startDate, /^\d{4}-\d{2}-\d{2}$/);
});

test('admin area needs a sign-in', async () => {
  for (const path of ['conferences', 'registrations', 'payments', 'email-templates', 'summary', 'me']) {
    assert.equal((await call('GET', `/api/admin/${path}`)).status, 401, path);
  }
  assert.equal((await call('POST', '/api/admin/login', { ...ADMIN, password: 'wrong' })).status, 401);
  const ok = await call('POST', '/api/admin/login', ADMIN);
  assert.equal(ok.status, 200);
  assert.ok(!JSON.stringify(ok.body).includes('scrypt'));
  const set = ok.headers.get('set-cookie')!;
  assert.match(set, /HttpOnly/);
  cookie = set.split(';')[0];
  assert.equal((await call('GET', '/api/admin/me')).body.email, ADMIN.email);
});

test('another website cannot make changes', async () => {
  assert.equal((await call('POST', '/api/admin/conferences', conference, { origin: 'https://evil.example' })).status, 403);
});

test('conferences can be created, edited and validated', async () => {
  const bad = await call('POST', '/api/admin/conferences', { ...conference, endDate: '2020-01-01', city: '' });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.fields.city);

  const created = await call('POST', '/api/admin/conferences', conference);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.slug, 'icat-99');
  assert.equal(created.body.isSample, false);
  assert.equal(created.body.fees.length, 6);
  assert.equal((await call('POST', '/api/admin/conferences', { ...conference, title: 'Other' })).body.error.fields.acronym !== undefined, true);

  const path = `/api/admin/conferences/${created.body.id}`;
  const updated = await call('PATCH', path, { city: 'Madurai', venueName: 'Main Hall', fees: [{ category: 'Listener / Attendee', preEnrolment: 100, standard: 120.5 }] });
  assert.equal(updated.body.city, 'Madurai');
  assert.equal(updated.body.title, conference.title);
  assert.equal(updated.body.fees.find((f: any) => f.category === 'Listener / Attendee').standard, 120.5);
  assert.equal((await call('PATCH', path, { finalDeadline: daysFromNow(90) })).status, 400);
  assert.equal((await call('PATCH', path, { topicSlug: 'nope' })).status, 400);
  assert.equal((await call('GET', '/api/conferences/icat-99')).body.city, 'Madurai');
});

test('a bulk upload is all or nothing', async () => {
  const make = (n: number, extra = {}) => ({ ...conference, acronym: `BULK-${n}`, title: `Bulk conference ${n}`, ...extra });
  assert.equal((await call('POST', '/api/admin/conferences/bulk', { conferences: [make(1), make(2, { acronym: 'ICAT-99' })] })).status, 409);
  assert.equal((await call('GET', '/api/admin/conferences?keyword=bulk')).body.total, 0);
  assert.equal((await call('POST', '/api/admin/conferences/bulk', { conferences: [make(1), make(2)] })).status, 201);
  const { items } = (await call('GET', '/api/admin/conferences?keyword=bulk')).body;
  assert.equal(items.length, 2);
  assert.equal((await call('DELETE', `/api/admin/conferences/${items[0].id}`)).status, 204);
});

test('page content shows publicly only once published', async () => {
  const { id } = (await call('GET', '/api/admin/conferences?keyword=icat-99')).body.items[0];
  const path = `/api/admin/conferences/${id}/content`;
  const content = { items: [{ title: 'Keynotes', text: 'Invited speakers.' }] };
  assert.equal((await call('PUT', `${path}/highlights`, { content, status: 'Draft' })).status, 200);
  assert.equal((await call('GET', '/api/conferences/icat-99')).body.content.highlights, undefined);
  await call('PUT', `${path}/highlights`, { content, status: 'Published' });
  assert.deepEqual((await call('GET', '/api/conferences/icat-99')).body.content.highlights, content);
  assert.equal((await call('PUT', `${path}/highlights`, { content: { items: 'x' } })).status, 400);
  assert.equal((await call('PUT', `${path}/unknown`, { content })).status, 400);
});

test('registration stores the fee from the database, not from the browser', async () => {
  const reply = await call('POST', '/api/registrations', { ...registration, amount: 1 });
  assert.equal(reply.status, 201, JSON.stringify(reply.body));
  assert.equal(reply.body.amount, 120.5);
  assert.equal(reply.body.status, 'Awaiting payment');
  assert.match(reply.body.reference, /^ICF-R-\d+$/);

  assert.equal((await call('POST', '/api/registrations', { ...registration, email: 'LISTENER@example.org' })).status, 409, 'double submission');
  assert.equal((await call('POST', '/api/registrations', { ...registration, feePeriod: 'Pre-enrolment' })).body.error.fields.feePeriod !== undefined, true);
  assert.ok((await call('POST', '/api/registrations', { ...registration, category: 'Author Presentation' })).body.error.fields.paperTitle);
  assert.ok((await call('POST', '/api/registrations', { ...registration, country: 'Atlantis' })).body.error.fields.country);
  assert.equal((await call('POST', '/api/registrations', { ...registration, conferenceSlug: 'iceds-27' })).status, 400, 'draft conference');
  assert.equal((await call('POST', '/api/registrations', { ...registration, consent: false })).status, 400);

  const author = { ...registration, category: 'Author Presentation' };
  assert.equal((await call('POST', '/api/registrations', { ...author, paperTitle: 'Paper one' })).status, 201);
  assert.equal((await call('POST', '/api/registrations', { ...author, paperTitle: 'Paper two' })).status, 201);

  const list = (await call('GET', '/api/admin/registrations?conference=icat-99&keyword=listener')).body;
  assert.equal(list.total, 3);
  const rows = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM participants');
  assert.equal(rows.rows[0].n, 1, 'one participant record for one person');
});

test('new registrations and website forms are emailed to the support inbox', async () => {
  const alerts = await mailTo(SUPPORT, 3);
  assert.equal(alerts.filter((m) => /Subject: New registration ICF-R-/.test(m)).length, 3, 'one alert per saved registration');
  assert.match(alerts[0], /Reply-To: listener@example\.org/i);

  const contact = { kind: 'contact', fullName: 'Asha Visitor', email: 'asha@example.org', country: 'India', subject: 'Venue question', enquiryType: 'General Enquiry', message: 'Is the venue close to the airport, please?', consent: true };
  assert.equal((await call('POST', '/api/messages', contact)).status, 204);
  const [mail] = (await mailTo(SUPPORT, 4)).slice(3);
  assert.match(mail, /Reply-To: asha@example\.org/);
  assert.match(mail, /close to the airport/);
  assert.equal((await call('POST', '/api/messages', { ...contact, consent: false })).status, 400);
  assert.equal((await call('POST', '/api/messages', { kind: 'unknown' })).status, 400);

  const paper = { kind: 'paper', fullName: 'Asha Visitor', email: 'asha@example.org', paperTitle: 'Test paper', institution: 'Example University', conferenceName: 'ICAT-99', conferenceDate: '2099-01-01', conferenceCity: 'Pune', conferenceCountry: 'India', presentationMode: 'Online presentation', fileName: 'paper.docx' };
  const notWord = await call('POST', '/api/messages', { ...paper, fileData: Buffer.from('plain text').toString('base64') });
  assert.ok(notWord.body.error.fields.paperFile, 'a renamed text file is refused');
  const word = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('rest of the document')]);
  assert.equal((await call('POST', '/api/messages', { ...paper, fileData: word.toString('base64') })).status, 204);
  assert.match((await mailTo(SUPPORT, 5))[4], /Content-Disposition: attachment; filename=paper\.docx/);
});

test('payment status is managed by the admin and drives the registration', async () => {
  const [first, second] = (await call('GET', '/api/admin/registrations?conference=icat-99')).body.items;
  const payment = await paymentOf(first.ref);
  assert.equal(payment.status, 'Pending');
  assert.equal(payment.method, 'Bank transfer');
  assert.equal(payment.region, 'Indian');
  const path = `/api/admin/payments/${payment.id}/status`;

  assert.equal((await call('PATCH', path, { status: 'Refunded' })).status, 409);
  const paid = await call('PATCH', path, { status: 'Successful', bankReference: 'UTR123', receivedOn: daysFromNow(0) });
  assert.equal(paid.body.status, 'Successful');
  assert.equal(paid.body.history[0].changedBy, 'Test Admin');
  assert.equal((await call('GET', `/api/admin/registrations/${first.id}`)).body.status, 'Confirmed');

  const totals = (await call('GET', '/api/admin/summary')).body;
  assert.deepEqual(totals.payments, { Pending: 2, Successful: 1, Failed: 0, Refunded: 0 });
  assert.equal(totals.registrations.reduce((n: number, r: { total: number }) => n + r.total, 0), 3);
  assert.equal(totals.months.length, 6);
  assert.equal(totals.months[5].total, 3, 'registrations this month');

  assert.equal((await call('POST', `/api/admin/registrations/${first.id}/cancel`)).status, 409, 'paid registration');

  await call('PATCH', path, { status: 'Refunded', note: 'Asked for a refund' });
  assert.equal((await call('GET', `/api/admin/registrations/${first.id}`)).body.status, 'Cancelled');

  assert.equal((await call('POST', `/api/admin/registrations/${second.id}/cancel`)).body.status, 'Cancelled');
  assert.equal((await paymentOf(second.ref)).status, 'Failed');

  // A conference with registrations is protected from deletion.
  const { id } = (await call('GET', '/api/admin/conferences?keyword=icat-99')).body.items[0];
  assert.equal((await call('DELETE', `/api/admin/conferences/${id}`)).status, 409);
});

test('email notifications are recorded from the templates', async () => {
  const { items } = (await call('GET', '/api/admin/email-notifications')).body;
  assert.equal(items.filter((n: any) => n.template === 'Registration confirmation').length, 3);
  const received = items.find((n: any) => n.template === 'Payment confirmation');
  assert.match(received.subject, /^Payment received for ICF-R-\d+$/);

  const mails = await mailTo('listener@example.org', 4);
  assert.equal(mails.filter((m) => /Subject: Your registration for ICAT-99 is received/.test(m)).length, 3, 'a confirmation for each registration');
  assert.ok(mails.some((m) => /Subject: Payment received for ICF-R-/.test(m)), 'payment confirmation');
  const statuses = () => db.query<{ status: string }>('SELECT DISTINCT status FROM email_notifications').then((r) => r.rows.map((x) => x.status));
  for (let i = 0; i < 100 && (await statuses()).join() !== 'Sent'; i++) await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(await statuses(), ['Sent']);

  assert.equal((await call('POST', '/api/admin/email-templates/reg-confirmation/test', { subject: 'Hello {{participant_name}}', body: 'Ref {{registration_ref}}', enabled: true })).status, 204);
  assert.match((await mailTo(ADMIN.email, 1))[0], /Subject: \[Test\] Hello Example Participant/);

  const t = { subject: 'New subject', body: 'New body', enabled: false };
  assert.equal((await call('PUT', '/api/admin/email-templates/reg-confirmation', t)).body.enabled, false);
  assert.equal((await call('PUT', '/api/admin/email-templates/none', t)).status, 404);
});

const signIn = (password: string) => call('POST', '/api/admin/login', { email: ADMIN.email, password }, { cookie: '' });

test('an admin can change the password, which signs out other devices', async () => {
  const other = (await signIn(ADMIN.password)).headers.get('set-cookie')!.split(';')[0];
  const wrong = await call('PUT', '/api/admin/password', { currentPassword: 'not-the-password', newPassword: 'another-password-1' });
  assert.ok(wrong.body.error.fields.currentPassword);
  assert.ok((await call('PUT', '/api/admin/password', { currentPassword: ADMIN.password, newPassword: '7-chars' })).body.error.fields.newPassword);

  assert.equal((await call('PUT', '/api/admin/password', { currentPassword: ADMIN.password, newPassword: 'another-password-1' })).status, 204);
  assert.equal((await call('GET', '/api/admin/me')).status, 200, 'this device stays signed in');
  assert.equal((await call('GET', '/api/admin/me', undefined, { cookie: other })).status, 401, 'other device');
  assert.equal((await signIn(ADMIN.password)).status, 401, 'old password');
});

test('a forgotten password is reset with an emailed link that works once', async () => {
  const forgot = (email: string) => call('POST', '/api/admin/password/forgot', { email });
  assert.equal((await forgot('nobody@example.org')).status, 204, 'same reply for an unknown account');
  assert.equal((await forgot(ADMIN.email)).status, 204);
  const [mail] = (await mailTo(ADMIN.email, 2)).slice(1);
  assert.ok(!inbox.some((m) => m.to === 'nobody@example.org'), 'no email to an unknown account');
  const token = mail.match(/http:\/\/localhost:5173\/admin\/reset-password#token=([\w-]+)/)![1];

  const reset = (t: string) => call('POST', '/api/admin/password/reset', { token: t, newPassword: '8-chars!' });
  assert.equal((await reset('made-up-token')).status, 400);
  assert.equal((await reset(token)).status, 204);
  assert.equal((await reset(token)).status, 400, 'second use');
  assert.equal((await call('GET', '/api/admin/me')).status, 401, 'every device is signed out');

  const fresh = await signIn('8-chars!');
  assert.equal(fresh.status, 200);
  cookie = fresh.headers.get('set-cookie')!.split(';')[0];

  await forgot(ADMIN.email);
  const second = (await mailTo(ADMIN.email, 3))[2];
  await db.query("UPDATE admin_password_resets SET expires_at = now() - interval '1 minute'");
  assert.equal((await reset(second.match(/token=([\w-]+)/)![1])).status, 400, 'expired link');
});

test('errors do not leak internals, and signing out ends the session', async () => {
  const broken = await fetch(`${base}/api/registrations`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(broken.status, 400);
  assert.ok(!(await broken.text()).includes('node_modules'));
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  assert.equal((await call('GET', '/api/admin/conferences/not-a-uuid')).status, 400);

  assert.equal((await call('POST', '/api/admin/logout')).status, 204);
  assert.equal((await call('GET', '/api/admin/me')).status, 401);
});
