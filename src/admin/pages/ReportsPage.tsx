import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { registrationFees } from '@/data/content';
import { allPayments, allRegistrations, getSummary, type RegistrationStatus } from '@/services/admin';
import { useLoad } from '@/hooks/useLoad';
import { dayFromTimestamp } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { AdminPageHeader, Panel, Table, downloadCsv, td, th } from '../components/AdminUI';
import { BarList } from '../components/Charts';
import { useToast } from '../components/Toast';

/** Standard reports and CSV downloads. Advanced revenue analytics are outside the agreed scope. */
export default function ReportsPage() {
  const toast = useToast();
  const [conf, setConf] = useState('');
  const { data: summary, failed, retry } = useLoad(getSummary);
  const groups = summary?.registrations ?? [];
  const count = (test: (g: (typeof groups)[number]) => boolean) => groups.filter(test).reduce((n, g) => n + g.total, 0);

  const byCategory = registrationFees
    .map((f) => ({ label: f.category, value: count((g) => g.category === f.category && (!conf || g.conferenceSlug === conf)) }))
    .sort((a, b) => b.value - a.value);
  const conferenceRows = Array.from(new Map(groups.map((g) => [g.conferenceSlug, g.conferenceAcronym])), ([slug, acronym]) => {
    const of = (status?: RegistrationStatus) => count((g) => g.conferenceSlug === slug && (!status || g.status === status));
    return { slug, acronym, total: of(), confirmed: of('Confirmed'), awaiting: of('Awaiting payment'), cancelled: of('Cancelled') };
  });
  const acronym = conferenceRows.find((c) => c.slug === conf)?.acronym;

  const reports = [
    { name: 'Registrations report', desc: 'All registrations with participant and category details', run: async () => downloadCsv('icf-registrations-report.csv', (await allRegistrations({ conference: conf })).map((r) => ({ Reference: r.ref, Name: r.name, Conference: r.conferenceAcronym, Category: r.category, Status: r.status, Date: dayFromTimestamp(r.createdAt) }))) },
    { name: 'Payment status report', desc: 'Transactions with registration references and status', run: async () => downloadCsv('icf-payments-report.csv', (await allPayments({ conference: conf })).map((p) => ({ Transaction: p.txn, Registration: p.regRef, Name: p.name, Method: p.method, AmountUSD: p.amount, Status: p.status, Date: dayFromTimestamp(p.createdAt) }))) },
    { name: 'Conference summary', desc: 'Registration counts per conference', run: async () => downloadCsv('icf-conference-summary.csv', conferenceRows.map((c) => ({ Conference: c.acronym, Total: c.total, Confirmed: c.confirmed, AwaitingPayment: c.awaiting, Cancelled: c.cancelled }))) },
  ];
  const download = (r: (typeof reports)[number]) =>
    r.run().then(
      () => toast(`${r.name} downloaded.`),
      () => toast(`${r.name} could not be downloaded. Try again.`),
    );

  if (failed) return <LoadError onRetry={retry} />;

  return (
    <>
      <AdminPageHeader
        title="Reports"
        intro="Download registration and payment reports, and review conference-wise counts."
        actions={
          <select aria-label="Conference" className="field-input py-2 text-sm" value={conf} onChange={(e) => setConf(e.target.value)}>
            <option value="">All conferences</option>
            {conferenceRows.map((c) => <option key={c.slug} value={c.slug}>{c.acronym}</option>)}
          </select>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel title="Registrations by category">
          <BarList data={byCategory} valueLabel="Registrations" title={`${acronym ? `${acronym}, by` : 'By'} registration category`} />
        </Panel>
        <Panel title="Download reports" bodyClass="p-0">
          <ul className="divide-y divide-rule">
            {reports.map((r) => (
              <li key={r.name} className="flex items-center gap-4 px-5 py-4">
                <FileSpreadsheet aria-hidden className="size-6 shrink-0 text-globe-600" strokeWidth={1.5} />
                <div className="flex-1">
                  <p className="font-semibold text-navy-900">{r.name}</p>
                  <p className="text-sm text-muted">{r.desc}</p>
                </div>
                <Button size="sm" variant="secondary" disabled={!groups.length} onClick={() => download(r)}>
                  <Download aria-hidden className="size-4" /> CSV
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Conference-wise registrations" className="mt-6" bodyClass="p-0">
        <Table caption="Registrations per conference">
          <thead>
            <tr>
              <th className={th}>Conference</th>
              <th className={`${th} text-right`}>Total</th>
              <th className={`${th} text-right`}>Confirmed</th>
              <th className={`${th} text-right`}>Awaiting payment</th>
              <th className={`${th} text-right`}>Cancelled</th>
            </tr>
          </thead>
          <tbody>
            {conferenceRows.map((c) => (
              <tr key={c.slug}>
                <td className={`${td} font-semibold text-navy-900`}>{c.acronym}</td>
                <td className={`${td} text-right tabular-nums`}>{c.total}</td>
                <td className={`${td} text-right tabular-nums`}>{c.confirmed}</td>
                <td className={`${td} text-right tabular-nums`}>{c.awaiting}</td>
                <td className={`${td} text-right tabular-nums`}>{c.cancelled}</td>
              </tr>
            ))}
            {!conferenceRows.length && (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">{summary ? 'No registrations yet.' : 'Loading registrations…'}</td></tr>
            )}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}
