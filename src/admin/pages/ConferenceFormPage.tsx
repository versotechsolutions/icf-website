import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import { registrationFees } from '@/data/content';
import { countries, countryByCode } from '@/data/countries';
import { topics } from '@/data/topics';
import { useForm } from '@/hooks/useForm';
import { useLoad } from '@/hooks/useLoad';
import { required, selectRequired, type Rule } from '@/utils/validation';
import { CheckboxField, SelectField, TextAreaField, TextField } from '@/components/forms/Fields';
import { CountryCombobox } from '@/components/forms/CountryCombobox';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { ApiError } from '@/services/api';
import { getConference, type AdminConference, type ConferenceInput } from '@/services/admin';
import type { ConferenceMode, ConferenceStatus } from '@/types';
import { AdminPageHeader, Panel } from '../components/AdminUI';
import { FormError } from '../components/AuthLayout';
import { useToast } from '../components/Toast';
import { useAdminData } from '../AdminData';

const endAfterStart: Rule = (v, all) => (v && all.startDate && v < all.startDate ? 'End date must be on or after the start date.' : null);
const deadlineBeforeStart: Rule = (v, all) => (v && all.startDate && v > all.startDate ? 'Deadline must be before the conference starts.' : null);

/** API field name → form field name, where they differ. */
const formField: Record<string, string> = { topicSlug: 'topic', countryCode: 'country', startTime: 'time' };

type FeeRow = { category: string; preEnrolment: string; standard: string };

/** Add / edit conference. Fields follow the "Single Events Upload" list in ICF Admin Dashboard.docx, within the agreed scope. */
export default function ConferenceFormPage() {
  const { id } = useParams();
  const load = useCallback(() => (id ? getConference(id) : Promise.resolve(undefined)), [id]);
  const { data, failed, retry } = useLoad(load);

  if (failed) {
    return (
      <>
        <BackLink />
        <LoadError onRetry={retry} />
      </>
    );
  }
  if (id && !data) return <p className="py-16 text-center text-muted">Loading the conference…</p>;
  return <ConferenceForm key={id ?? 'new'} existing={data} />;
}

function BackLink() {
  return (
    <Link to="/admin/conferences" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-globe-700 hover:underline">
      <ArrowLeft aria-hidden className="size-4" /> Conferences
    </Link>
  );
}

function ConferenceForm({ existing }: { existing?: AdminConference }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { conferences = [], addConferences, updateConference } = useAdminData();
  const [image, setImage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [fees, setFees] = useState<FeeRow[]>(() =>
    (existing?.fees?.length ? existing.fees : registrationFees).map((f) => ({ category: f.category, preEnrolment: String(f.preEnrolment), standard: String(f.standard) })),
  );

  const uniqueAcronym: Rule = (v) =>
    v.trim() && conferences.some((c) => c.id !== existing?.id && c.acronym.toLowerCase() === v.trim().toLowerCase()) ? 'Another conference already uses this short form.' : null;

  const form = useForm(
    {
      title: existing?.title ?? '',
      acronym: existing?.acronym ?? '',
      topic: existing?.topicSlug ?? '',
      eventType: existing?.eventType ?? 'Conference',
      mode: existing?.mode ?? 'In person',
      startDate: existing?.startDate ?? '',
      endDate: existing?.endDate ?? '',
      time: existing?.startTime ?? '09:00',
      timezone: existing?.timezone ?? 'Asia/Kolkata',
      venueName: existing?.venueName ?? '',
      venueAddress: existing?.venueAddress ?? '',
      city: existing?.city ?? '',
      state: existing?.state ?? '',
      country: existing ? (countryByCode(existing.countryCode)?.name ?? '') : '',
      description: existing?.description ?? '',
      earlyDeadline: existing?.earlyDeadline ?? '',
      finalDeadline: existing?.finalDeadline ?? '',
      submissionDeadline: existing?.submissionDeadline ?? '',
      tags: existing?.tags.join(', ') ?? '',
      status: existing?.status ?? 'Draft',
      featured: String(existing?.featured ?? false),
    },
    {
      title: [required('the conference title')],
      acronym: [required('the short form, for example ICICGB-26'), uniqueAcronym],
      topic: [selectRequired('a subject area')],
      eventType: [],
      mode: [],
      startDate: [required('the start date')],
      endDate: [required('the end date'), endAfterStart],
      time: [],
      timezone: [],
      venueName: [],
      venueAddress: [],
      city: [required('the city')],
      state: [],
      country: [selectRequired('the country')],
      description: [required('a description')],
      earlyDeadline: [deadlineBeforeStart],
      finalDeadline: [deadlineBeforeStart],
      submissionDeadline: [deadlineBeforeStart],
      tags: [],
      status: [],
      featured: [],
    },
  );

  const feeProblem = fees.some((f) => [f.preEnrolment, f.standard].some((v) => v.trim() === '' || !(Number(v) >= 0))) ? 'Enter every fee as a number, 0 or more.' : '';

  const save = form.handleSubmit(async (v) => {
    if (feeProblem) return setSaveError(feeProblem);
    const input: ConferenceInput = {
      title: v.title.trim(),
      acronym: v.acronym.trim().toUpperCase(),
      topicSlug: v.topic,
      eventType: v.eventType as ConferenceInput['eventType'],
      mode: v.mode as ConferenceMode,
      countryCode: countries.find((c) => c.name === v.country)?.code ?? '',
      city: v.city.trim(),
      state: v.state || null,
      venueName: v.venueName || null,
      venueAddress: v.venueAddress || null,
      venueMapUrl: existing?.venueMapUrl ?? null,
      venueStatus: existing?.venueStatus ?? 'Tentative',
      startDate: v.startDate,
      endDate: v.endDate,
      startTime: v.time || '09:00',
      timezone: v.timezone,
      aboutTitle: existing?.aboutTitle ?? 'About the conference',
      description: v.description.trim(),
      earlyDeadline: v.earlyDeadline || null,
      finalDeadline: v.finalDeadline || null,
      submissionDeadline: v.submissionDeadline || null,
      tags: v.tags.split(',').map((t) => t.trim()).filter(Boolean),
      status: v.status as ConferenceStatus,
      featured: v.featured === 'true',
      fees: fees.map((f) => ({ category: f.category, preEnrolment: Number(f.preEnrolment), standard: Number(f.standard) })),
    };
    setSaving(true);
    setSaveError('');
    try {
      if (existing) await updateConference(existing.id, input);
      else await addConferences([input]);
      toast(`${input.acronym} ${existing ? 'saved' : 'created'}.`);
      navigate('/admin/conferences');
    } catch (err) {
      if (err instanceof ApiError) {
        form.reject(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [formField[k] ?? k, m])));
        setSaveError(err.message);
      } else {
        setSaveError('The conference could not be saved. Check your internet connection and try again.');
      }
      setSaving(false);
    }
  });

  const setFee = (i: number, key: 'preEnrolment' | 'standard', value: string) => setFees((list) => list.map((f, j) => (j === i ? { ...f, [key]: value } : f)));

  return (
    <>
      <BackLink />
      <AdminPageHeader title={existing ? `Edit ${existing.acronym}` : 'Add conference'} intro="Fields marked * are required. Dates and fees appear on the public conference page." />
      <form noValidate onSubmit={save} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Conference details">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Conference title" required className="sm:col-span-2" {...form.field('title')} />
              <TextField label="Short form and year" required placeholder="ICICGB-26" {...form.field('acronym')} />
              <SelectField label="Subject area" required placeholder="Choose a subject area" options={topics.map((t) => ({ value: t.slug, label: t.name }))} {...form.field('topic')} />
              <SelectField label="Event type" options={['Conference', 'Seminar', 'Workshop', 'Symposium']} {...form.field('eventType')} />
              <SelectField label="Format" options={['In person', 'Hybrid', 'Online']} {...form.field('mode')} />
              <TextAreaField label="Description" required className="sm:col-span-2" rows={5} hint="Shown as 'About the conference' on the public page. Leave a blank line between paragraphs." {...form.field('description')} />
            </div>
          </Panel>
          <Panel title="Date and venue">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="Start date" required type="date" {...form.field('startDate')} />
              <TextField label="End date" required type="date" {...form.field('endDate')} />
              <TextField label="Start time" type="time" {...form.field('time')} />
              <SelectField label="Time zone" options={['Asia/Kolkata', 'Asia/Tokyo', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Paris', 'America/New_York', 'Australia/Melbourne', 'UTC']} {...form.field('timezone')} />
              <TextField label="Venue name" {...form.field('venueName')} />
              <TextField label="Venue address" {...form.field('venueAddress')} />
              <TextField label="City" required {...form.field('city')} />
              <TextField label="State / region" {...form.field('state')} />
              <CountryCombobox id="f-country" label="Country" required valueKey="name" value={form.values.country} onChange={(v) => form.set('country', v)} onBlur={form.field('country').onBlur} error={form.errors.country} />
            </div>
          </Panel>
          <Panel title="Fees and deadlines">
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField label="Early registration deadline" type="date" {...form.field('earlyDeadline')} />
              <TextField label="Final registration deadline" type="date" {...form.field('finalDeadline')} />
              <TextField label="Paper submission deadline" type="date" {...form.field('submissionDeadline')} />
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <caption className="mb-2 text-left text-sm font-semibold text-navy-900">Registration fees (USD)</caption>
                <thead>
                  <tr className="text-muted">
                    <th className="py-2 font-semibold">Category</th>
                    <th className="py-2 font-semibold">Pre-enrolment</th>
                    <th className="py-2 font-semibold">Standard</th>
                  </tr>
                </thead>
                <tbody>
                  {fees.map((f, i) => (
                    <tr key={f.category} className="border-t border-rule">
                      <td className="py-2 pr-3">{f.category}</td>
                      <td className="py-1.5 pr-3">
                        <input aria-label={`${f.category} pre-enrolment fee`} className="field-input max-w-28 py-1.5" type="number" min={0} step="0.01" value={f.preEnrolment} onChange={(e) => setFee(i, 'preEnrolment', e.target.value)} />
                      </td>
                      <td className="py-1.5">
                        <input aria-label={`${f.category} standard fee`} className="field-input max-w-28 py-1.5" type="number" min={0} step="0.01" value={f.standard} onChange={(e) => setFee(i, 'standard', e.target.value)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publishing">
            <div className="space-y-5">
              <SelectField label="Status" options={['Draft', 'Pending', 'Published', 'Completed']} {...form.field('status')} />
              <CheckboxField id="f-featured" name="featured" label="Feature on the homepage" checked={form.values.featured === 'true'} onChange={form.field('featured').onChange} />
              <TextField label="Tags" hint="Separate with commas" {...form.field('tags')} />
              {saveError && <FormError>{saveError}</FormError>}
              <div className="flex flex-col gap-2 border-t border-rule pt-5">
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving…' : existing ? 'Save changes' : 'Create conference'}
                </Button>
                <Button type="button" variant="secondary" onClick={() => navigate('/admin/conferences')}>
                  Cancel
                </Button>
              </div>
            </div>
          </Panel>
          <Panel title="Conference image">
            <label htmlFor="f-image" className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed border-navy-100 bg-mist p-6 text-center text-sm text-muted hover:border-navy-800">
              {image ? <img src={image} alt="Selected conference image preview" className="max-h-40 rounded" /> : <ImagePlus aria-hidden className="size-8 text-globe-600" strokeWidth={1.4} />}
              <span className="font-semibold text-navy-900">{image ? 'Replace image' : 'Upload image'}</span>
              <span>JPG or PNG, up to 2 MB. Preview only: images are not stored yet.</span>
            </label>
            <input
              id="f-image"
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setImage(URL.createObjectURL(f));
              }}
            />
          </Panel>
        </div>
      </form>
    </>
  );
}
