import { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { registrationFees } from '@/data/content';
import { allRegistrations, getSummary, listRegistrations } from '@/services/admin';
import { useLoad } from '@/hooks/useLoad';
import { dayFromTimestamp, formatUsd } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { Pagination } from '@/components/ui/Pagination';
import { AdminPageHeader, Panel, StatusBadge, Table, downloadCsv, td, th } from '../components/AdminUI';
import { useToast } from '../components/Toast';

const PAGE = 12;

export default function RegistrationsPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [conf, setConf] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  // Search once typing pauses, rather than on every key.
  const [keyword, setKeyword] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setKeyword(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const { data: summary } = useLoad(getSummary);
  const conferences = new Map(summary?.registrations.map((r) => [r.conferenceSlug, r.conferenceAcronym]));
  const load = useCallback(() => listRegistrations({ keyword, conference: conf, category: cat, status, page, pageSize: PAGE }), [keyword, conf, cat, status, page]);
  const { data, failed, retry } = useLoad(load);
  const filtered = keyword || conf || cat || status;

  const exportCsv = async () => {
    const rows = await allRegistrations({ keyword, conference: conf, category: cat, status }).catch(() => null);
    if (!rows) return toast('The registrations could not be exported. Try again.');
    downloadCsv(
      'icf-registrations.csv',
      rows.map((r) => ({ Reference: r.ref, Name: r.name, Email: r.email, Country: r.country, Institution: r.institution, Conference: r.conferenceAcronym, Category: r.category, Period: r.period, AmountUSD: r.amount, Status: r.status, Date: dayFromTimestamp(r.createdAt) })),
    );
    toast(`Exported ${rows.length} registration${rows.length === 1 ? '' : 's'} to CSV.`);
  };

  const sel = 'field-input py-2 text-sm';
  return (
    <>
      <AdminPageHeader
        title="Registration management"
        intro="View participant details, registration categories and status."
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download aria-hidden className="size-4" /> Export CSV
          </Button>
        }
      />
      <div className="mb-4 grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="relative">
          <label htmlFor="r-q" className="sr-only">Search registrations</label>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input id="r-q" className={`${sel} pl-9`} placeholder="Name, email, reference or institution" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        <select aria-label="Conference" className={sel} value={conf} onChange={(e) => { setConf(e.target.value); setPage(1); }}>
          <option value="">All conferences</option>
          {Array.from(conferences, ([slug, acronym]) => <option key={slug} value={slug}>{acronym}</option>)}
        </select>
        <select aria-label="Category" className={sel} value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {registrationFees.map((f) => <option key={f.category}>{f.category}</option>)}
        </select>
        <select aria-label="Status" className={sel} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option>Confirmed</option>
          <option>Awaiting payment</option>
          <option>Cancelled</option>
        </select>
      </div>
      {failed && <LoadError onRetry={retry} />}
      <Panel bodyClass="p-0" className={failed ? 'hidden' : undefined}>
        <Table caption="Registrations">
          <thead>
            <tr>
              <th className={th}>Reference</th>
              <th className={th}>Participant</th>
              <th className={th}>Institution</th>
              <th className={th}>Conference</th>
              <th className={th}>Category</th>
              <th className={`${th} text-right`}>Fee</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((r) => (
              <tr key={r.ref} className="hover:bg-mist/60">
                <td className={`${td} font-semibold text-navy-900`}>
                  {r.ref}
                  <span className="block text-xs font-normal text-muted tabular-nums">{dayFromTimestamp(r.createdAt)}</span>
                </td>
                <td className={td}>
                  {r.name}
                  <span className="block text-xs text-muted">{r.email}</span>
                </td>
                <td className={td}>
                  {r.institution}
                  <span className="block text-xs text-muted">{r.country}</span>
                </td>
                <td className={td}>{r.conferenceAcronym}</td>
                <td className={td}>
                  {r.category}
                  <span className="block text-xs text-muted">{r.period}</span>
                </td>
                <td className={`${td} text-right tabular-nums`}>{formatUsd(r.amount)}</td>
                <td className={td}><StatusBadge status={r.status} /></td>
              </tr>
            ))}
            {!data?.items.length && (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-muted">{!data ? 'Loading registrations…' : filtered ? 'No registrations match these filters.' : 'No registrations yet.'}</td></tr>
            )}
          </tbody>
        </Table>
      </Panel>
      <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-sm text-muted">{data && `${data.total} registration${data.total === 1 ? '' : 's'}`}</p>
        <Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} />
      </div>
    </>
  );
}
