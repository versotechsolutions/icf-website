import { Link } from 'react-router-dom';
import { CalendarCheck2, CalendarRange, CreditCard, Users } from 'lucide-react';
import { countryByCode } from '@/data/countries';
import { getSummary, listRegistrations, type AdminSummary } from '@/services/admin';
import { useLoad } from '@/hooks/useLoad';
import { LoadError } from '@/components/ui/LoadError';
import { dayFromTimestamp, formatDateRange, formatMonthKey } from '@/utils/format';
import { AdminPageHeader, Panel, StatCard, StatusBadge, Table, td, th } from '../components/AdminUI';
import { AreaChart } from '../components/Charts';
import { useAdminData } from '../AdminData';

const loadDashboard = () => Promise.all([getSummary(), listRegistrations({ pageSize: 6 })]);
const countOf = (rows: AdminSummary['registrations'] = []) => rows.reduce((n, r) => n + r.total, 0);

export default function DashboardPage() {
  const { conferences = [] } = useAdminData();
  const today = new Date().toISOString().slice(0, 10);
  const by = (s: string) => conferences.filter((c) => c.status === s).length;
  const upcoming = conferences.filter((c) => c.status === 'Published' && c.startDate >= today);
  const completed = conferences.filter((c) => c.status === 'Completed' || c.endDate < today).length;

  const { data, failed, retry } = useLoad(loadDashboard);
  const [summary, recent] = data ?? [];
  const registrations = summary?.registrations;
  const perMonth = summary?.months.map((m) => ({ label: formatMonthKey(m.month).slice(0, 3), value: m.total })) ?? [];

  if (failed) return <LoadError onRetry={retry} />;

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        intro="An overview of conferences, registrations and payments."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total conferences" value={conferences.length} note={`${by('Published')} published, ${by('Draft')} draft, ${by('Pending')} pending`} icon={CalendarRange} />
        <StatCard label="Upcoming conferences" value={upcoming.length} note={`${completed} completed`} icon={CalendarCheck2} />
        <StatCard label="Registrations" value={summary ? countOf(registrations) : '—'} note={summary && `${countOf(registrations?.filter((r) => r.status === 'Awaiting payment'))} awaiting payment`} icon={Users} />
        <StatCard label="Successful payments" value={summary?.payments.Successful ?? '—'} note={summary && `${summary.payments.Pending} pending verification`} icon={CreditCard} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Registrations per month">
          {summary && (
            <AreaChart
              data={perMonth}
              valueLabel="Registrations"
              title={`New registrations by month, ${formatMonthKey(summary.months[0].month)} to ${formatMonthKey(summary.months[summary.months.length - 1].month)}`}
            />
          )}
        </Panel>
        <Panel title="Next conferences" action={<Link to="/admin/conferences" className="text-sm font-semibold text-globe-700 hover:underline">All conferences</Link>} bodyClass="p-0">
          <ul className="divide-y divide-rule">
            {upcoming.slice(0, 5).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">{c.acronym}</p>
                  <p className="truncate text-sm text-muted">
                    {formatDateRange(c.startDate, c.endDate)}, {c.city}, {countryByCode(c.countryCode)?.name}
                  </p>
                </div>
                <span className="whitespace-nowrap text-sm tabular-nums text-muted">{countOf(registrations?.filter((r) => r.conferenceSlug === c.slug))} reg.</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Recent registrations" className="mt-6" bodyClass="p-0" action={<Link to="/admin/registrations" className="text-sm font-semibold text-globe-700 hover:underline">View all</Link>}>
        <Table caption="Most recent registrations">
          <thead>
            <tr>
              <th className={th}>Reference</th>
              <th className={th}>Participant</th>
              <th className={th}>Conference</th>
              <th className={th}>Category</th>
              <th className={th}>Date</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {recent?.items.map((r) => (
              <tr key={r.ref}>
                <td className={`${td} font-semibold text-navy-900`}>{r.ref}</td>
                <td className={td}>
                  {r.name}
                  <span className="block text-xs text-muted">{r.country}</span>
                </td>
                <td className={td}>{r.conferenceAcronym}</td>
                <td className={td}>{r.category}</td>
                <td className={`${td} tabular-nums`}>{dayFromTimestamp(r.createdAt)}</td>
                <td className={td}>
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
            {!recent?.items.length && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">{recent ? 'No registrations yet.' : 'Loading registrations…'}</td></tr>
            )}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}
