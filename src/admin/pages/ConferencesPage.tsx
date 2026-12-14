import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileSpreadsheet, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import { countryByCode } from '@/data/countries';
import { topicBySlug } from '@/data/topics';
import { formatDateRange } from '@/utils/format';
import { Button, buttonClass } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LoadError } from '@/components/ui/LoadError';
import { ApiError } from '@/services/api';
import type { AdminConference } from '@/services/admin';
import { AdminPageHeader, Panel, SegmentedFilter, StatusBadge, Table, td, th } from '../components/AdminUI';
import { useToast } from '../components/Toast';
import { useAdminData } from '../AdminData';
import { FormError } from '../components/AuthLayout';
import { BulkUploadDialog } from '../components/BulkUploadDialog';

const statuses = ['All', 'Published', 'Draft', 'Pending', 'Completed'] as const;

export default function ConferencesPage() {
  const toast = useToast();
  const { conferences, failed, retry, removeConference } = useAdminData();
  const rows = useMemo(() => conferences ?? [], [conferences]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<(typeof statuses)[number]>('All');
  const [confirm, setConfirm] = useState<AdminConference | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((c) => (status === 'All' || c.status === status) && (!s || `${c.title} ${c.acronym} ${c.city}`.toLowerCase().includes(s)));
  }, [rows, q, status]);

  const closeConfirm = () => {
    setConfirm(null);
    setDeleteError('');
  };
  const remove = async (c: AdminConference) => {
    setDeleting(true);
    setDeleteError('');
    try {
      await removeConference(c.id);
      toast(`${c.acronym} deleted.`);
      closeConfirm();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError && err.status === 409
          ? `${c.acronym} has registrations, so it cannot be deleted. Set its status to Completed instead.`
          : err instanceof ApiError
            ? err.message
            : 'The conference could not be deleted. Check your internet connection and try again.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (failed) return <LoadError onRetry={retry} />;

  return (
    <>
      <AdminPageHeader
        title="Conference management"
        intro="Create, edit and remove conferences, one at a time or up to 10 at once from an Excel file."
        actions={
          <>
            <Button variant="secondary" onClick={() => setBulkOpen(true)}>
              <FileSpreadsheet aria-hidden className="size-4" /> Bulk upload (Excel)
            </Button>
            <Link to="/admin/conferences/new" className={buttonClass('primary', 'md')}>
              <Plus aria-hidden className="size-4" /> Add conference
            </Link>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SegmentedFilter label="Filter by status" options={statuses} value={status} onChange={setStatus} />
        <div className="relative md:w-72">
          <label htmlFor="conf-search" className="sr-only">
            Search conferences
          </label>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input id="conf-search" className="field-input pl-9" placeholder="Search title, acronym or city" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <Panel bodyClass="p-0">
        <Table caption="Conferences">
          <thead>
            <tr>
              <th className={th}>Conference</th>
              <th className={th}>Subject area</th>
              <th className={th}>Dates</th>
              <th className={th}>Location</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="hover:bg-mist/60">
                <td className={td}>
                  <span className="flex items-center gap-1.5 font-semibold text-navy-900">
                    {c.acronym}
                    {c.featured && <Star aria-label="Featured" className="size-3.5 fill-gold-400 text-gold-500" />}
                    {c.isSample && <span className="rounded bg-gold-300/40 px-1.5 py-0.5 text-[0.7rem] font-semibold text-gold-700">Sample</span>}
                  </span>
                  <span className="block max-w-xs truncate text-xs text-muted">{c.title}</span>
                </td>
                <td className={td}>{topicBySlug(c.topicSlug)?.name}</td>
                <td className={`${td} whitespace-nowrap`}>{formatDateRange(c.startDate, c.endDate)}</td>
                <td className={td}>
                  {c.city}, {countryByCode(c.countryCode)?.name}
                </td>
                <td className={td}>
                  <StatusBadge status={c.status} />
                </td>
                <td className={`${td} text-right`}>
                  <div className="inline-flex gap-1">
                    <Link to={`/admin/conferences/${c.id}/edit`} className="rounded p-2 text-navy-800 hover:bg-navy-50" aria-label={`Edit ${c.acronym}`}>
                      <Pencil className="size-4" />
                    </Link>
                    <button onClick={() => setConfirm(c)} className="rounded p-2 text-danger hover:bg-danger/10" aria-label={`Delete ${c.acronym}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted">
                  {conferences ? 'No conferences match. Change the status filter or search term.' : 'Loading conferences…'}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </Panel>
      <p className="mt-3 text-sm text-muted">
        Showing {list.length} of {rows.length} conferences.
      </p>

      <Modal open={!!confirm} onClose={closeConfirm} title="Delete conference?">
        <p>
          <strong className="text-navy-900">{confirm?.acronym}</strong> and its page content will be removed from the website. A conference that already has registrations cannot be deleted.
        </p>
        {deleteError && <div className="mt-4"><FormError>{deleteError}</FormError></div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={closeConfirm}>
            Keep conference
          </Button>
          <Button className="!bg-danger hover:!bg-danger/90" disabled={deleting} onClick={() => remove(confirm!)}>
            {deleting ? 'Deleting…' : 'Delete conference'}
          </Button>
        </div>
      </Modal>
      <BulkUploadDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />
    </>
  );
}
