import { useCallback, useState } from 'react';
import { BadgeCheck, CircleDollarSign, Clock3, XCircle } from 'lucide-react';
import { ApiError } from '@/services/api';
import { getSummary, listPayments, markPaymentReceived, type AdminPayment, type PaymentStatus } from '@/services/admin';
import { useLoad } from '@/hooks/useLoad';
import { dayFromTimestamp, formatUsd } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { AdminPageHeader, Panel, SegmentedFilter, StatCard, StatusBadge, Table, td, th } from '../components/AdminUI';
import { useToast } from '../components/Toast';

const filters = ['All', 'Successful', 'Pending', 'Failed', 'Refunded'] as const;
const regions = ['All regions', 'Indian', 'International'] as const;

const PAGE = 20;

/** Payment status tracking. Payments are bank transfers that an admin marks as received. */
export default function PaymentsPage() {
  const toast = useToast();
  const [f, setF] = useState<(typeof filters)[number]>('All');
  const [region, setRegion] = useState<(typeof regions)[number]>('All regions');

  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<AdminPayment | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: summary, retry: reloadSummary } = useLoad(getSummary);
  const load = useCallback(
    () => listPayments({ status: f === 'All' ? undefined : f, region: region === 'All regions' ? undefined : region, page, pageSize: PAGE }),
    [f, region, page],
  );
  const { data, failed, retry } = useLoad(load);
  const count = (s: PaymentStatus) => summary?.payments[s] ?? '—';
  const filtered = f !== 'All' || region !== 'All regions';

  const markReceived = async (p: AdminPayment) => {
    setSaving(true);
    try {
      await markPaymentReceived(p.id);
      toast(`${p.txn} marked as received. Registration ${p.regRef} is confirmed.`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'The payment could not be updated. Check your internet connection and try again.');
    }
    setSaving(false);
    setConfirm(null);
    retry();
    reloadSummary();
  };

  return (
    <>
      <AdminPageHeader title="Payment status" intro="Track successful, pending and failed transactions with their registration references." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Successful" value={count('Successful')} icon={BadgeCheck} />
        <StatCard label="Pending" value={count('Pending')} note="Bank transfers need verification" icon={Clock3} />
        <StatCard label="Failed" value={count('Failed')} icon={XCircle} />
        <StatCard label="Refunded" value={count('Refunded')} icon={CircleDollarSign} />
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:justify-between">
        <SegmentedFilter label="Filter by payment status" options={filters} value={f} onChange={(v) => { setF(v); setPage(1); }} />
        <SegmentedFilter label="Filter by region" options={regions} value={region} onChange={(v) => { setRegion(v); setPage(1); }} />
      </div>
      {failed && <LoadError onRetry={retry} />}
      <Panel bodyClass="p-0" className={failed ? 'hidden' : undefined}>
        <Table caption="Payments">
          <thead>
            <tr>
              <th className={th}>Transaction ID</th>
              <th className={th}>Registration</th>
              <th className={th}>Participant</th>
              <th className={th}>Method</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={th}>Date</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((p) => (
              <tr key={p.id} className="hover:bg-mist/60">
                <td className={`${td} font-mono text-[0.85rem] text-navy-900`}>{p.txn}</td>
                <td className={td}>{p.regRef}</td>
                <td className={td}>
                  {p.name}
                  <span className="block text-xs text-muted">{p.region}</span>
                </td>
                <td className={td}>{p.method}</td>
                <td className={`${td} text-right tabular-nums`}>{formatUsd(p.amount)}</td>
                <td className={`${td} tabular-nums`}>{dayFromTimestamp(p.createdAt)}</td>
                <td className={td}><StatusBadge status={p.status} /></td>
                <td className={`${td} text-right`}>
                  {p.status === 'Pending' ? (
                    <Button size="sm" variant="secondary" onClick={() => setConfirm(p)}>
                      Mark received
                    </Button>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
            {!data?.items.length && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-muted">{!data ? 'Loading payments…' : filtered ? 'No payments match these filters.' : 'No payments yet.'}</td></tr>
            )}
          </tbody>
        </Table>
      </Panel>
      <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-sm text-muted">{data && `${data.total} transaction${data.total === 1 ? '' : 's'}`}</p>
        <Pagination page={page} totalPages={data?.totalPages ?? 1} onChange={setPage} />
      </div>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Mark payment as received?">
        {confirm && (
          <p>
            Check that <strong className="text-navy-900">{formatUsd(confirm.amount)}</strong> from <strong className="text-navy-900">{confirm.name}</strong> has reached the ICF bank account. Registration{' '}
            {confirm.regRef} will then be confirmed.
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(null)}>
            Not yet
          </Button>
          <Button disabled={saving} onClick={() => confirm && markReceived(confirm)}>
            {saving ? 'Saving…' : 'Payment received'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
