import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, Info, Loader2 } from 'lucide-react';
import { registrationCategoriesIntro, registrationFees, registrationInfo, registrationIntro, registrationRules, registrationSteps } from '@/data/content';
import { site } from '@/data/site';
import { listAllConferences } from '@/services/conferences';
import { ApiError } from '@/services/api';
import { submitRegistration, type RegistrationReceipt } from '@/services/registrations';
import { useLoad } from '@/hooks/useLoad';
import { useEventSite } from '@/hooks/useEventSite';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useForm } from '@/hooks/useForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { EventInfoLayout } from '@/layouts/EventInfoLayout';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { SupportEmail } from '@/components/ui/SupportEmail';
import { CheckboxField, SelectField, TextField } from '@/components/forms/Fields';
import { CountryCombobox } from '@/components/forms/CountryCombobox';
import { ContactBlock } from '@/components/layout/ContactBlock';
import { checked, email, phone, required, selectRequired, type Rule } from '@/utils/validation';
import { formatDate, formatUsd, isPastDay } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { Conference } from '@/types';

const presentingCategories = ['Author Presentation', 'Virtual Keynote Speaker Registration', 'Pre-recorded Video Submission', 'Online Presentation'];

const periodLabel = { pre: 'Pre-enrolment', standard: 'Standard participation' } as const;
type Period = keyof typeof periodLabel;
const usd = (amount: number) => `USD ${amount.toFixed(2)}`;

/** The conference's own fees, or the standard ICF fees until one is chosen. */
const feesOf = (conf: Conference | undefined) => conf?.fees ?? registrationFees;

/** Whether a fee period's deadline has passed for the given conference. */
const isClosed = (conf: Conference | undefined, p: Period) => !!conf?.registrationDeadlines && isPastDay(conf.registrationDeadlines[p]);

/**
 * Fee table: one radio button per fee (category × period); choosing one pre-fills the registration form.
 * Once a period's deadline has passed its fees are struck through and can no longer be chosen.
 */
function FeeTable({ conf, selected, period, onPick }: { conf?: Conference; selected: string; period: string; onPick: (c: string, p: Period) => void }) {
  const head = (p: Period) => (
    <th scope="col" className="px-5 py-3.5 font-semibold">
      {periodLabel[p]}
      {conf?.registrationDeadlines && (
        <span className="block text-[0.85rem] font-medium text-white/75">
          {isClosed(conf, p) ? 'Closed' : 'Until'} {formatDate(conf.registrationDeadlines[p])}
        </span>
      )}
    </th>
  );
  return (
    <fieldset className="mt-6 min-w-0">
      <legend className="sr-only">Choose your registration category and fee</legend>
      <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-rule">
        <table className="w-full min-w-[34rem] text-left">
          <caption className="sr-only">Registration categories and fees in US dollars</caption>
          <thead className="bg-navy-900 text-white">
            <tr>
              <th scope="col" className="px-5 py-3.5 font-semibold">Category</th>
              {head('pre')}
              {head('standard')}
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {feesOf(conf).map((f) => {
              const rowSel = f.category === selected;
              const cell = (p: Period, amount: number) => {
                const closed = isClosed(conf, p);
                return (
                  <td className="border-l border-rule transition-colors has-[:checked]:bg-globe-100">
                    <label className={cn('flex items-center gap-3 px-5 py-3.5', closed ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-mist')}>
                      <input
                        type="radio"
                        name="registration-fee"
                        value={`${f.category}|${p}`}
                        checked={rowSel && period === p}
                        disabled={closed}
                        onChange={() => onPick(f.category, p)}
                        aria-label={`${f.category}, ${periodLabel[p].toLowerCase()}: ${usd(amount)}${closed ? ' (closed)' : ''}`}
                        className="size-[1.15rem] shrink-0 accent-globe-600 disabled:cursor-not-allowed"
                      />
                      <span className={cn('font-semibold tabular-nums', closed ? 'text-muted line-through' : 'text-navy-900')}>{usd(amount)}</span>
                    </label>
                  </td>
                );
              };
              return (
                <tr key={f.category} className={cn(rowSel && 'bg-globe-100/40')}>
                  <th scope="row" className="px-5 py-3.5 font-semibold text-navy-900">
                    {f.category}
                  </th>
                  {cell('pre', f.preEnrolment)}
                  {cell('standard', f.standard)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </fieldset>
  );
}

export default function RegistrationPage() {
  usePageMeta('Registration', 'Register for an International Conference Forum (ICF) conference: categories, fees in USD and registration steps.');
  const { data: listed, failed, retry } = useLoad(listAllConferences);
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  // "Join as Attendee" on the event banner links here with ?category=attendee to preselect the Listener / Attendee fee.
  const [params] = useSearchParams();
  const startCategory = params.get('category') === 'attendee' ? 'Listener / Attendee' : '';
  // On an event site the conference is already known, so its fee deadlines apply straight away.
  const eventConf = useEventSite()?.conference;
  const conferences = listed ?? (eventConf ? [eventConf] : []);
  const findConf = (slug: string) => conferences.find((c) => c.slug === slug);

  const periodOpen: Rule = (v, all) => (isClosed(findConf(all.conference), v as Period) ? 'This fee period has closed for the chosen conference.' : null);
  const paperRequired: Rule = (v, all) => (presentingCategories.includes(all.category) && !v.trim() ? 'Enter the title of the paper you will present.' : null);

  const form = useForm(
    { fullName: '', email: '', phoneCode: '+91', phone: '', country: '', institution: '', conference: eventConf?.slug ?? '', category: startCategory, period: isClosed(eventConf, 'pre') ? 'standard' : 'pre', paperTitle: '', coAuthors: '0', consent: 'false' },
    {
      fullName: [required('your full name')],
      email: [required('your email address'), email],
      phoneCode: [],
      phone: [required('your phone number'), phone],
      country: [selectRequired('your country')],
      institution: [required('your organisation or institution')],
      conference: [selectRequired('a conference')],
      category: [selectRequired('a registration category')],
      period: [periodOpen],
      paperTitle: [paperRequired],
      coAuthors: [],
      consent: [checked('Confirm that you have read the registration notes to continue.')],
    },
  );

  const pick = (c: string, p: Period) => {
    form.set('category', c);
    form.set('period', p);
  };
  const selectedConf = findConf(form.values.conference);
  const fees = feesOf(selectedConf);
  const fee = fees.find((f) => f.category === form.values.category);
  const amount = fee ? (form.values.period === 'pre' ? fee.preEnrolment : fee.standard) : null;

  const submit = form.handleSubmit(async ({ conference, period, consent, ...v }) => {
    setSending(true);
    setSendError('');
    try {
      setReceipt(
        await submitRegistration({ ...v, conferenceSlug: conference, feePeriod: period === 'pre' ? 'Pre-enrolment' : 'Standard', consent: consent === 'true' }),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const { conferenceSlug, feePeriod, ...fields } = err.fields;
        form.reject({ ...fields, ...(conferenceSlug && { conference: conferenceSlug }), ...(feePeriod && { period: feePeriod }) });
        setSendError(err.message);
      } else {
        setSendError('Your registration could not be sent. Check your internet connection and try again.');
      }
    } finally {
      setSending(false);
    }
  });

  const formBody = (
    <>
      {receipt ? (
        <div role="status" className={cn(!eventConf && 'mt-8', 'rounded-[var(--radius-lg)] border border-success/30 bg-success/5 p-8')}>
          <CheckCircle2 aria-hidden className="size-9 text-success" />
          <h3 className="mt-4 text-h3">Registration received</h3>
          <p className="mt-2 max-w-[60ch] text-ink/85">
            Thank you, {form.values.fullName}. Your registration for {receipt.conferenceAcronym} as {receipt.category} has been saved and is awaiting payment of {formatUsd(receipt.amount)}.
          </p>
          <p className="mt-3 text-ink/85">
            Your registration reference is <strong className="whitespace-nowrap text-navy-900">{receipt.reference}</strong>. Please keep it for your records.
          </p>
          <p className="mt-3 max-w-[60ch] text-ink/85">
            Payment is by bank transfer. For the account details, quote your reference when you email <SupportEmail /> or call{' '}
            <a className="link-underline whitespace-nowrap" href={site.contact.phoneHref}>
              {site.contact.phone}
            </a>
            .
          </p>
          <Button
            variant="secondary"
            className="mt-6"
            onClick={() => {
              form.reset();
              setReceipt(null);
            }}
          >
            Start a new registration
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className={cn(!eventConf && 'mt-8', 'grid gap-10 xl:grid-cols-[minmax(0,1fr)_17rem]')}>
          <div className="space-y-10">
            {form.submitted && form.errorCount > 0 && (
              <div role="alert" className="rounded-[var(--radius-md)] border border-danger/40 bg-danger/5 px-4 py-3 text-[0.95rem] text-danger">
                {form.errorCount === 1 ? 'One field needs attention.' : `${form.errorCount} fields need attention.`} Check the highlighted fields below.
              </div>
            )}
            <fieldset className="grid gap-5 sm:grid-cols-2">
              <legend className="mb-4 font-serif text-xl font-semibold text-navy-900">Personal details</legend>
              <TextField label="Full name" required autoComplete="name" className="sm:col-span-2" {...form.field('fullName')} />
              <TextField label="Email address" required type="email" autoComplete="email" {...form.field('email')} />
              <div className="grid grid-cols-[6.5rem_1fr] gap-2">
                <TextField label="Code" required autoComplete="tel-country-code" {...form.field('phoneCode')} />
                <TextField label="Phone number" required type="tel" autoComplete="tel-national" {...form.field('phone')} />
              </div>
              <CountryCombobox
                id="f-country"
                label="Country"
                required
                valueKey="name"
                value={form.values.country}
                onChange={(v) => form.set('country', v)}
                onBlur={form.field('country').onBlur}
                error={form.errors.country}
                placeholder="Search countries"
              />
              <TextField label="Organisation / institution" required autoComplete="organization" {...form.field('institution')} />
            </fieldset>

            <fieldset className="grid gap-5 sm:grid-cols-2">
              <legend className="mb-4 font-serif text-xl font-semibold text-navy-900">Conference details</legend>
              <SelectField
                label="Conference"
                required
                className="sm:col-span-2"
                placeholder={listed || failed ? 'Choose a conference' : 'Loading conferences…'}
                hint={
                  failed && (
                    <>
                      The conference list could not be loaded.{' '}
                      <button type="button" className="link-underline font-semibold" onClick={retry}>
                        Try again
                      </button>
                    </>
                  )
                }
                options={conferences.map((c) => ({ value: c.slug, label: `${c.acronym}: ${c.title}` }))}
                {...form.field('conference')}
              />
              <SelectField label="Registration category" required placeholder="Choose a category" options={fees.map((f) => f.category)} {...form.field('category')} />
              <SelectField
                label="Fee period"
                required
                options={[
                  { value: 'pre', label: `Pre-enrolment${isClosed(selectedConf, 'pre') ? ' (closed)' : ''}` },
                  { value: 'standard', label: `Standard participation${isClosed(selectedConf, 'standard') ? ' (closed)' : ''}` },
                ]}
                {...form.field('period')}
              />
              {presentingCategories.includes(form.values.category) && (
                <>
                  <TextField label="Paper title" required className="sm:col-span-2" {...form.field('paperTitle')} />
                  <SelectField
                    label="Number of co-authors"
                    hint="A maximum of five authors/co-authors are allowed per paper."
                    options={['0', '1', '2', '3', '4']}
                    {...form.field('coAuthors')}
                  />
                </>
              )}
            </fieldset>

            <CheckboxField
              id="f-consent"
              name="consent"
              checked={form.values.consent === 'true'}
              onChange={form.field('consent').onChange}
              onBlur={form.field('consent').onBlur}
              error={form.errors.consent}
              label="I have read the important notes, including the registration deadlines and payment proof requirements."
            />
            {sendError && (
              <p role="alert" className="rounded-[var(--radius-md)] border border-danger/40 bg-danger/5 px-4 py-3 text-[0.95rem] text-danger">
                {sendError}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="lg" disabled={sending}>
                {sending && <Loader2 aria-hidden className="size-4 animate-spin" />}
                {sending ? 'Submitting…' : 'Continue to payment'}
              </Button>
            </div>
          </div>

          {/* Live summary */}
          <aside aria-label="Registration summary" className={cn('self-start rounded-[var(--radius-lg)] border border-rule bg-mist p-5', !eventConf && 'xl:sticky xl:top-28')}>
            <h3 className="font-serif text-lg font-semibold">Summary</h3>
            <dl className="mt-4 space-y-3 text-[0.95rem]">
              <div>
                <dt className="text-sm text-muted">Conference</dt>
                <dd className="font-semibold text-navy-900">{selectedConf ? selectedConf.acronym : 'Not chosen'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Category</dt>
                <dd className="font-semibold text-navy-900">{form.values.category || 'Not chosen'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Fee period</dt>
                <dd className="font-semibold text-navy-900">{form.values.period === 'pre' ? 'Pre-enrolment' : 'Standard participation'}</dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-rule pt-4">
              <p className="text-sm text-muted">Registration fee</p>
              <p className="font-serif text-3xl font-semibold text-navy-900 tabular-nums">{amount !== null ? formatUsd(amount) : '—'}</p>
            </div>
            {/* The event popup is itself opened from "Make payment", so it does not repeat the button. */}
            {!eventConf && (
              <Button type="button" variant="gold" className="mt-5 w-full" disabled aria-describedby="pay-note">
                <CreditCard aria-hidden className="size-4" />
                Make payment
              </Button>
            )}
            <p id="pay-note" className="mt-2 text-left text-xs text-muted">
              Payment is by bank transfer. Contact the ICF Conference Coordinator for the account details.
            </p>
          </aside>
        </form>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title="Register for ICF conference"
        crumbs={[{ label: 'Registration' }]}
        intro={registrationIntro}
      />
      <EventInfoLayout>
        <section aria-labelledby="info-h">
          <h2 id="info-h" className="text-h2">
            Registration information
          </h2>
          <span className="rule-gold mt-4" aria-hidden />
          <p className="mt-6 max-w-[66ch] leading-relaxed text-ink/90">{registrationInfo}</p>
          <p className="mt-4 max-w-[66ch] leading-relaxed text-ink/90">
            For assistance with registration fees, payment procedures, or bank transfer details, please contact the ICF Conference Coordinator at{' '}
            <a className="link-underline" href={site.contact.phoneHref}>
              {site.contact.phone}
            </a>{' '}
            or email{' '}
            <a className="link-underline whitespace-nowrap max-[359px]:text-[0.8rem]" href={`mailto:${site.contact.supportEmail}`}>
              {site.contact.supportEmail}
            </a>
            . Our Conference Coordination Team will be happy to assist you with your registration and payment-related queries.
          </p>
        </section>

        <section id="fees" aria-labelledby="fees-h" className="mt-16 scroll-mt-28">
          <h2 id="fees-h" className="text-h2">
            Registration categories and fees
          </h2>
          <span className="rule-gold mt-4" aria-hidden />
          <p className="mt-6 max-w-[66ch] leading-relaxed text-ink/90">{registrationCategoriesIntro}</p>
          <FeeTable conf={selectedConf} selected={form.values.category} period={form.values.period} onPick={pick} />
          {isClosed(selectedConf, 'pre') && isClosed(selectedConf, 'standard') && (
            <p className="mt-3 font-semibold text-danger">Registration for {selectedConf?.acronym} has closed.</p>
          )}
          {eventConf ? (
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button variant="gold" size="lg" onClick={() => setFormOpen(true)} disabled={isClosed(eventConf, 'pre') && isClosed(eventConf, 'standard')}>
                <CreditCard aria-hidden className="size-5" />
                Make payment
              </Button>
              <p className="flex items-center gap-2 text-sm text-muted">
                <Info aria-hidden className="size-4" /> Choose a fee, then select Make payment to fill in your registration details.
              </p>
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <Info aria-hidden className="size-4" /> Choose a fee to pre-fill the registration form below.
            </p>
          )}
        </section>

        {/* On an event site the form opens in a popup from "Make payment"; the main site shows it on the page. */}
        {eventConf ? (
          <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Registration form" size="lg">
            {formBody}
          </Modal>
        ) : (
          <section id="register-form" aria-labelledby="form-h" className="mt-16 scroll-mt-28">
            <h2 id="form-h" className="text-h2">
              Registration form
            </h2>
            <span className="rule-gold mt-4" aria-hidden />
            {formBody}
          </section>
        )}

        <section aria-labelledby="notes-h" className="mt-16">
          <h2 id="notes-h" className="text-h2">
            Important notes
          </h2>
          <span className="rule-gold mt-4" aria-hidden />
          <ol className="mt-8 space-y-6">
            {registrationSteps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[3rem_1fr] gap-4">
                <span className="inline-flex size-11 items-center justify-center rounded-full bg-navy-900 font-serif text-lg font-semibold text-gold-300">{i + 1}</span>
                <div>
                  <h3 className="font-serif text-xl font-semibold">{s.title}</h3>
                  <p className="mt-1 leading-relaxed text-ink/85">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <ul className="mt-8 space-y-2 rounded-[var(--radius-md)] border-l-4 border-gold-500 bg-gold-50 px-5 py-4">
            {registrationRules.map((r) => (
              <li key={r} className="flex gap-3">
                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-gold-700" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </section>

        <ContactBlock className="mt-16" showWebsite={false} intro="For more information about our committees or if you have any inquiries, feel free to reach out." />
      </EventInfoLayout>
    </>
  );
}
