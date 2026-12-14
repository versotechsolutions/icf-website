import { useCallback, useEffect, useState } from 'react';
import { Eye, Send } from 'lucide-react';
import { useLoad } from '@/hooks/useLoad';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { ApiError } from '@/services/api';
import { listNotifications, listTemplates, sendTestEmail, updateTemplate, type EmailTemplate } from '@/services/admin';
import { dayFromTimestamp } from '@/utils/format';
import { AdminPageHeader, Panel, StatusBadge, Table, td, th } from '../components/AdminUI';
import { FormError } from '../components/AuthLayout';
import { useToast } from '../components/Toast';
import { cn } from '@/utils/cn';

const previewValues: Record<string, string> = {
  participant_name: 'Example Participant',
  conference_title: 'Example International Conference',
  conference_acronym: 'EXC-27',
  conference_date: '18 Jan 2027',
  registration_ref: 'ICF-R-1001',
  amount: 'USD 200.00',
};
const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => previewValues[k] ?? `{{${k}}}`);
const loadRecent = () => listNotifications({ pageSize: 20 });

export default function EmailsPage() {
  const toast = useToast();
  const templatesLoad = useLoad(listTemplates);
  const recent = useLoad(loadRecent);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [activeId, setActiveId] = useState('');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<'save' | 'test' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (templatesLoad.data) {
      setTemplates(templatesLoad.data);
      setActiveId((id) => id || templatesLoad.data![0]?.id || '');
    }
  }, [templatesLoad.data]);

  const active = templates.find((t) => t.id === activeId);
  const update = (patch: Partial<EmailTemplate>) => setTemplates((ts) => ts.map((t) => (t.id === activeId ? { ...t, ...patch } : t)));

  const run = useCallback(
    async (kind: 'save' | 'test', t: EmailTemplate) => {
      setBusy(kind);
      setError('');
      try {
        if (kind === 'save') {
          const saved = await updateTemplate(t);
          setTemplates((ts) => ts.map((x) => (x.id === saved.id ? saved : x)));
          toast(`${t.name} template saved.`);
        } else {
          await sendTestEmail(t);
          toast('Test email sent to your admin email address.');
        }
      } catch (err) {
        setError(err instanceof ApiError ? [err.message, ...Object.values(err.fields)].join(' ') : 'The request could not be completed. Check your internet connection and try again.');
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );

  if (templatesLoad.failed) return <LoadError onRetry={templatesLoad.retry} />;

  return (
    <>
      <AdminPageHeader title="Email notifications" intro="Edit the automatic emails sent to participants and review recent sends." />
      {!active ? (
        <p className="py-12 text-center text-muted">Loading templates…</p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
          <Panel title="Templates" bodyClass="p-2">
            <ul>
              {templates.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => {
                      setActiveId(t.id);
                      setPreview(false);
                      setError('');
                    }}
                    aria-current={t.id === activeId ? 'true' : undefined}
                    className={cn('w-full rounded-[var(--radius-sm)] border-l-2 px-3 py-2.5 text-left', t.id === activeId ? 'border-gold-500 bg-mist' : 'border-transparent hover:bg-mist/70')}
                  >
                    <span className="block font-semibold text-navy-900">{t.name}</span>
                    <span className="block text-xs text-muted">{t.trigger}</span>
                    <span className={cn('mt-1 inline-block text-xs font-semibold', t.enabled ? 'text-success' : 'text-muted')}>{t.enabled ? 'On' : 'Off'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel
            title={active.name}
            action={
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="size-4 accent-navy-900" checked={active.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
                Send automatically
              </label>
            }
          >
            <p className="text-sm text-muted">Trigger: {active.trigger}</p>
            {preview ? (
              <div className="mt-5 rounded-[var(--radius-md)] border border-rule">
                <div className="border-b border-rule bg-mist px-5 py-3 text-sm">
                  <p>
                    <span className="text-muted">From:</span> ICF &lt;support@internationalconferenceforum.com&gt;
                  </p>
                  <p>
                    <span className="text-muted">Subject:</span> <strong>{fill(active.subject)}</strong>
                  </p>
                </div>
                <div className="whitespace-pre-line px-5 py-5 leading-relaxed">{fill(active.body)}</div>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="t-subject" className="text-[0.92rem] font-semibold text-navy-900">
                    Subject
                  </label>
                  <input id="t-subject" className="field-input" value={active.subject} onChange={(e) => update({ subject: e.target.value })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="t-body" className="text-[0.92rem] font-semibold text-navy-900">
                    Message
                  </label>
                  <textarea id="t-body" rows={10} className="field-input font-[inherit]" value={active.body} onChange={(e) => update({ body: e.target.value })} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-900">Merge fields</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {Object.keys(previewValues).map((k) => (
                      <li key={k}>
                        <button type="button" onClick={() => update({ body: `${active.body}{{${k}}}` })} className="rounded-full bg-globe-100 px-2.5 py-1 font-mono text-xs text-globe-700 hover:bg-globe-600 hover:text-white">
                          {`{{${k}}}`}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            {error && (
              <div className="mt-5">
                <FormError>{error}</FormError>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2 border-t border-rule pt-5">
              <Button disabled={!!busy} onClick={() => run('save', active)}>
                {busy === 'save' ? 'Saving…' : 'Save template'}
              </Button>
              <Button variant="secondary" onClick={() => setPreview((p) => !p)}>
                <Eye aria-hidden className="size-4" /> {preview ? 'Edit' : 'Preview'}
              </Button>
              <Button variant="ghost" disabled={!!busy} onClick={() => run('test', active)}>
                <Send aria-hidden className="size-4" /> {busy === 'test' ? 'Sending…' : 'Send test email'}
              </Button>
            </div>
          </Panel>
        </div>
      )}

      <Panel title="Recent notifications" className="mt-6" bodyClass="p-0">
        {recent.failed ? (
          <LoadError onRetry={recent.retry} />
        ) : (
          <Table caption="Recent email notifications">
            <thead>
              <tr>
                <th className={th}>Template</th>
                <th className={th}>Recipient</th>
                <th className={th}>Subject</th>
                <th className={th}>Date</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.data?.items.map((e) => (
                <tr key={e.id}>
                  <td className={`${td} font-semibold text-navy-900`}>{e.template ?? '—'}</td>
                  <td className={td}>{e.to}</td>
                  <td className={td}>{e.subject}</td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{dayFromTimestamp(e.createdAt)}</td>
                  <td className={td}>
                    <StatusBadge status={e.status} />
                  </td>
                </tr>
              ))}
              {recent.data?.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-muted">
                    No emails yet. A confirmation is sent when someone registers.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
