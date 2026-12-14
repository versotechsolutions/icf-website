import { useCallback, useState, type ReactNode } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { agendaHighlights, conferenceHighlights } from '@/data/content';
import { site } from '@/data/site';
import { useLoad } from '@/hooks/useLoad';
import { Button } from '@/components/ui/Button';
import { LoadError } from '@/components/ui/LoadError';
import { ApiError } from '@/services/api';
import { listContent, saveContent, type AdminConference, type ContentSections, type SavedSection } from '@/services/admin';
import type { ConferenceSeo, LabelledText } from '@/types';
import { AdminPageHeader, Panel, SegmentedFilter } from '../components/AdminUI';
import { FormError } from '../components/AuthLayout';
import { useToast } from '../components/Toast';
import { useAdminData } from '../AdminData';

/**
 * Conference-specific content management: the sections of each event page
 * (About, Highlights, Programme, Venue, Gallery uploads) plus basic SEO fields.
 * Field list follows "Content Update Dashboard" and "SEO Dashboard" in ICF Admin Dashboard.docx.
 * About and Venue are part of the conference record; Highlights, Programme and SEO are page sections with their own Draft / Published status.
 */
const sections = ['About', 'Highlights', 'Programme', 'Venue', 'Gallery', 'SEO'] as const;
type Section = (typeof sections)[number];

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[0.92rem] font-semibold text-navy-900">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function ContentPage() {
  const { conferences, failed, retry } = useAdminData();
  const [chosenId, setChosenId] = useState<string>();
  const [section, setSection] = useState<Section>('About');
  // Falls back to the first conference if none is chosen or the chosen one was deleted.
  const conf = conferences?.find((c) => c.id === chosenId) ?? conferences?.[0];

  const header = (actions?: ReactNode) => <AdminPageHeader title="Conference content" intro="Edit the content shown on each conference's public page." actions={actions} />;

  if (failed) return <LoadError onRetry={retry} />;
  if (!conferences) return <>{header()}<p className="py-12 text-center text-muted">Loading conferences…</p></>;
  if (!conf) {
    return (
      <>
        {header()}
        <Panel>
          <p className="text-muted">There are no conferences in the list. Add or import a conference under Conferences first.</p>
        </Panel>
      </>
    );
  }

  const hasPublicPage = conf.status === 'Published' || conf.status === 'Completed';
  return (
    <>
      {header(
        <select aria-label="Conference" className="field-input py-2 text-sm" value={conf.id} onChange={(e) => setChosenId(e.target.value)}>
          {conferences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.acronym}
            </option>
          ))}
        </select>,
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedFilter label="Page section" options={sections} value={section} onChange={setSection} />
        {hasPublicPage ? (
          <a href={`/event/${conf.slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-globe-700 hover:underline">
            View public page
          </a>
        ) : (
          <span className="text-sm text-muted">No public page until the conference is published</span>
        )}
      </div>
      <SectionContent conf={conf} section={section} />
    </>
  );
}

/** Loads the saved page sections of one conference. */
function SectionContent({ conf, section }: { conf: AdminConference; section: Section }) {
  const load = useCallback(() => listContent(conf.id), [conf.id]);
  const { data, failed, retry } = useLoad(load);
  const [saved, setSaved] = useState<SavedSection[]>();
  const sectionsNow = saved ?? data;

  if (failed) return <LoadError onRetry={retry} />;
  if (!sectionsNow) return <p className="py-12 text-center text-muted">Loading…</p>;
  return <SectionForm key={`${conf.id}-${section}`} conf={conf} section={section} saved={sectionsNow} onSaved={setSaved} />;
}

const find = <S extends keyof ContentSections>(saved: SavedSection[], s: S) => saved.find((x) => x.section === s) as (SavedSection & { content: ContentSections[S] }) | undefined;

function SectionForm({ conf, section, saved, onSaved }: { conf: AdminConference; section: Section; saved: SavedSection[]; onSaved: (s: SavedSection[]) => void }) {
  const toast = useToast();
  const { updateConference } = useAdminData();
  const highlights = find(saved, 'highlights');
  const programme = find(saved, 'programme');
  const seo = find(saved, 'seo');
  const isPageSection = section === 'Highlights' || section === 'Programme' || section === 'SEO';
  const pageSection = { Highlights: highlights, Programme: programme, SEO: seo }[section as 'Highlights' | 'Programme' | 'SEO'];

  const [about, setAbout] = useState({ aboutTitle: conf.aboutTitle, description: conf.description });
  const [venue, setVenue] = useState({ venueName: conf.venueName ?? '', venueAddress: conf.venueAddress ?? '', venueMapUrl: conf.venueMapUrl ?? '', venueStatus: conf.venueStatus });
  const [items, setItems] = useState<LabelledText[]>(highlights?.content.items ?? conferenceHighlights);
  const [agenda, setAgenda] = useState({ intro: programme?.content.intro ?? '', highlights: (programme?.content.highlights ?? agendaHighlights).join('\n') });
  const [meta, setMeta] = useState<ConferenceSeo>(
    seo?.content ?? {
      metaTitle: `${conf.title} (${conf.acronym})`,
      metaDescription: `${conf.title}: call for papers, registration, programme and venue.`,
      metaKeywords: null,
      ogTitle: conf.title,
      canonicalUrl: `https://${site.domain}/event/${conf.slug}`,
      robots: 'index, follow',
      twitterCard: 'summary_large_image',
    },
  );
  const [status, setStatus] = useState<'Draft' | 'Published'>(pageSection?.status ?? 'Draft');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      if (section === 'About') await updateConference(conf.id, about);
      else if (section === 'Venue') await updateConference(conf.id, { ...venue, venueName: venue.venueName || null, venueAddress: venue.venueAddress || null, venueMapUrl: venue.venueMapUrl || null });
      else if (section === 'Highlights') onSaved(await saveContent(conf.id, 'highlights', { items }, status));
      else if (section === 'Programme') onSaved(await saveContent(conf.id, 'programme', { intro: agenda.intro || null, highlights: agenda.highlights.split('\n').map((l) => l.trim()).filter(Boolean) }, status));
      else if (section === 'SEO') onSaved(await saveContent(conf.id, 'seo', meta, status));
      toast(`${section} for ${conf.acronym} saved.`);
    } catch (err) {
      setError(err instanceof ApiError ? [err.message, ...Object.values(err.fields)].join(' ') : 'The changes could not be saved. Check your internet connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const text = (value: string | null) => value ?? '';
  const setSeo = (key: keyof ConferenceSeo) => (e: { target: { value: string } }) => setMeta((m) => ({ ...m, [key]: e.target.value || null }));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <Panel title={`${section}: ${conf.acronym}`}>
        {section === 'About' && (
          <div className="space-y-5">
            <Field id="c-title" label="Content title">
              <input id="c-title" className="field-input" value={about.aboutTitle} onChange={(e) => setAbout((a) => ({ ...a, aboutTitle: e.target.value }))} />
            </Field>
            <Field id="c-body" label="Content (leave a blank line between paragraphs)">
              <textarea id="c-body" rows={10} className="field-input" value={about.description} onChange={(e) => setAbout((a) => ({ ...a, description: e.target.value }))} />
            </Field>
          </div>
        )}
        {section === 'Highlights' && (
          <div className="space-y-3">
            {items.map((h, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
                <label htmlFor={`h-${i}`} className="sr-only">
                  Highlight {i + 1} title
                </label>
                <input id={`h-${i}`} className="field-input" placeholder="Title" value={h.title} onChange={(e) => setItems((hs) => hs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <label htmlFor={`h-${i}-text`} className="sr-only">
                  Highlight {i + 1} text
                </label>
                <input id={`h-${i}-text`} className="field-input" placeholder="Text" value={h.text} onChange={(e) => setItems((hs) => hs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                <button onClick={() => setItems((hs) => hs.filter((_, j) => j !== i))} className="rounded p-2 text-danger hover:bg-danger/10" aria-label={`Remove highlight ${i + 1}`}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={() => setItems((hs) => [...hs, { title: '', text: '' }])}>
              <Plus aria-hidden className="size-4" /> Add highlight
            </Button>
          </div>
        )}
        {section === 'Programme' && (
          <div className="space-y-5">
            <Field id="p-intro" label="Agenda introduction">
              <textarea id="p-intro" rows={4} className="field-input" value={agenda.intro} onChange={(e) => setAgenda((a) => ({ ...a, intro: e.target.value }))} />
            </Field>
            <Field id="p-hl" label="Key agenda highlights (one per line)">
              <textarea id="p-hl" rows={7} className="field-input" value={agenda.highlights} onChange={(e) => setAgenda((a) => ({ ...a, highlights: e.target.value }))} />
            </Field>
            <Field id="p-file" label="Programme PDF">
              <input id="p-file" type="file" accept="application/pdf" className="text-sm" onChange={(e) => e.target.files?.length && toast('Uploading PDF files is not available yet.')} />
            </Field>
          </div>
        )}
        {section === 'Venue' && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="v-name" label="Venue name">
              <input id="v-name" className="field-input" value={venue.venueName} onChange={(e) => setVenue((v) => ({ ...v, venueName: e.target.value }))} />
            </Field>
            <Field id="v-city" label="City">
              <input id="v-city" className="field-input" value={conf.city} readOnly aria-describedby="v-city-hint" />
              <span id="v-city-hint" className="text-xs text-muted">
                Change the city under Conferences.
              </span>
            </Field>
            <div className="sm:col-span-2">
              <Field id="v-addr" label="Address (one line per row)">
                <textarea id="v-addr" rows={4} className="field-input" value={venue.venueAddress} onChange={(e) => setVenue((v) => ({ ...v, venueAddress: e.target.value }))} />
              </Field>
            </div>
            <Field id="v-map" label="Map link">
              <input id="v-map" className="field-input" placeholder="https://maps.google.com/…" value={venue.venueMapUrl} onChange={(e) => setVenue((v) => ({ ...v, venueMapUrl: e.target.value }))} />
            </Field>
            <Field id="v-tent" label="Venue status">
              <select id="v-tent" className="field-input" value={venue.venueStatus} onChange={(e) => setVenue((v) => ({ ...v, venueStatus: e.target.value as 'Tentative' | 'Confirmed' }))}>
                <option>Tentative</option>
                <option>Confirmed</option>
              </select>
            </Field>
          </div>
        )}
        {section === 'Gallery' && (
          <div>
            <label htmlFor="g-up" className="flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-md)] border border-dashed border-navy-100 bg-mist p-10 text-center text-sm text-muted hover:border-navy-800">
              <ImagePlus aria-hidden className="size-8 text-globe-600" strokeWidth={1.4} />
              <span className="font-semibold text-navy-900">Upload photographs</span>
              <span>JPG or PNG. Add alt text for each image after upload.</span>
            </label>
            <input id="g-up" type="file" multiple accept="image/jpeg,image/png" className="sr-only" onChange={(e) => toast(`${e.target.files?.length ?? 0} file(s) selected. Uploading is not available yet.`)} />
            <p className="mt-4 text-sm text-muted">No photographs uploaded for {conf.acronym} yet.</p>
          </div>
        )}
        {section === 'SEO' && (
          <div className="grid gap-5">
            <Field id="s-title" label="Meta title">
              <input id="s-title" className="field-input" value={text(meta.metaTitle)} onChange={setSeo('metaTitle')} />
            </Field>
            <Field id="s-desc" label="Meta description">
              <textarea id="s-desc" rows={3} className="field-input" value={text(meta.metaDescription)} onChange={setSeo('metaDescription')} />
            </Field>
            <Field id="s-kw" label="Meta keywords">
              <input id="s-kw" className="field-input" placeholder="conference, research, …" value={text(meta.metaKeywords)} onChange={setSeo('metaKeywords')} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="s-og" label="OG title">
                <input id="s-og" className="field-input" value={text(meta.ogTitle)} onChange={setSeo('ogTitle')} />
              </Field>
              <Field id="s-can" label="Canonical URL">
                <input id="s-can" className="field-input" value={text(meta.canonicalUrl)} onChange={setSeo('canonicalUrl')} />
              </Field>
              <Field id="s-rob" label="Robots">
                <select id="s-rob" className="field-input" value={meta.robots} onChange={(e) => setMeta((m) => ({ ...m, robots: e.target.value as ConferenceSeo['robots'] }))}>
                  <option>index, follow</option>
                  <option>noindex, nofollow</option>
                </select>
              </Field>
              <Field id="s-tw" label="Twitter card">
                <select id="s-tw" className="field-input" value={meta.twitterCard} onChange={(e) => setMeta((m) => ({ ...m, twitterCard: e.target.value as ConferenceSeo['twitterCard'] }))}>
                  <option>summary_large_image</option>
                  <option>summary</option>
                </select>
              </Field>
            </div>
          </div>
        )}
      </Panel>
      <Panel title="Publish">
        {section === 'Gallery' ? (
          <p className="text-sm text-muted">Photographs cannot be uploaded yet.</p>
        ) : (
          <>
            {isPageSection ? (
              <Field id="c-status" label="Content status">
                <select id="c-status" className="field-input" value={status} onChange={(e) => setStatus(e.target.value as 'Draft' | 'Published')}>
                  <option>Draft</option>
                  <option>Published</option>
                </select>
              </Field>
            ) : (
              <p className="text-sm text-muted">Shown on the public page while the conference is published.</p>
            )}
            {error && (
              <div className="mt-4">
                <FormError>{error}</FormError>
              </div>
            )}
            <Button className="mt-5 w-full" disabled={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </>
        )}
      </Panel>
    </div>
  );
}
