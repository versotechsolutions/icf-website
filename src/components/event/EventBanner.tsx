import { Link } from 'react-router-dom';
import { CalendarDays, CircleArrowRight, FileText, FileUp, Handshake, Laptop, Lightbulb, MapPin, TrendingUp, Users } from 'lucide-react';
import { pillars } from '@/data/content';
import { countryByCode } from '@/data/countries';
import { topicBySlug } from '@/data/topics';
import { useSitePath } from '@/hooks/useEventSite';
import { Container } from '@/components/ui/Container';
import { SampleTag } from '@/components/ui/Notice';
import { cn } from '@/utils/cn';
import { formatDateRange } from '@/utils/format';
import type { Conference } from '@/types';

const pillarIcons = [Users, Lightbulb, Handshake, TrendingUp];

/** Banner call-to-action buttons: rounded pills that lift and glow gently on hover. */
const ctaClass =
  'relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-[0.95rem] font-bold transition duration-200 hover:-translate-y-0.5';
const ctaGold =
  'bg-gradient-to-b from-[#f7dc8e] via-gold-300 to-gold-500 text-navy-950 ring-1 ring-gold-300 shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_10px_24px_rgb(0_0_0/0.35)] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_0_28px_rgb(217_171_74/0.6)]';
const ctaGlass =
  'border-[1.5px] border-white/70 bg-navy-900/45 text-white backdrop-blur-md hover:border-white hover:shadow-[0_0_24px_rgb(230_197_120/0.35)]';
/** Soft gold glow along the bottom edge of the glass buttons. */
const ctaGlow =
  'pointer-events-none absolute -bottom-0.5 left-1/2 h-[2px] w-1/2 -translate-x-1/2 bg-gradient-to-r from-transparent via-gold-300 to-transparent';

/**
 * Conference banner shown at the top of every event site page, with the client-supplied ICF banner artwork as its
 * background. The conference title is the page heading only on the event home; inner pages have their own heading.
 */
export function EventBanner({ conference: conf, isHome }: { conference: Conference; isHome: boolean }) {
  const sitePath = useSitePath();
  const country = countryByCode(conf.countryCode);
  const topic = topicBySlug(conf.topicSlug);
  const Title = isHome ? 'h1' : 'p';

  const facts = [
    { icon: CalendarDays, label: 'Dates', value: formatDateRange(conf.startDate, conf.endDate) },
    { icon: MapPin, label: 'Location', value: `${conf.city}, ${country?.name}` },
    { icon: Laptop, label: 'Format', value: conf.mode, note: conf.mode === 'Hybrid' ? 'Online + In person' : undefined },
  ];

  return (
    <section aria-label="Conference" className="relative overflow-hidden bg-navy-950 text-white">
      <picture>
        <source srcSet="/images/home-banner-900.webp 900w, /images/home-banner.webp 1774w" sizes="100vw" type="image/webp" />
        <img src="/images/home-banner.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-top opacity-40" />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-800/85 to-globe-700/30" aria-hidden />
      <Container className="relative py-12 sm:py-14">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-[var(--radius-sm)] border border-gold-400/70 px-2.5 py-1 font-serif text-lg font-semibold text-gold-300">{conf.acronym}</span>
          {topic && <span className="text-white/85">{topic.name}</span>}
          <SampleTag />
        </div>
        <Title className="mt-4 max-w-4xl text-left font-serif text-[1.85rem] font-bold leading-[1.15] tracking-[-0.01em] text-balance text-white sm:text-[2.35rem]">
          {conf.title}
        </Title>
        <span className="mt-5 block h-1 w-24 rounded-full bg-gold-400" aria-hidden />

        {/* Date, location and format in one glass panel (stacked on phones) */}
        <dl className="relative mt-6 flex w-fit max-w-full flex-col divide-y divide-white/20 overflow-hidden rounded-[12px] border border-white/35 bg-gradient-to-br from-globe-700/45 via-navy-800/70 to-navy-900/80 shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_10px_26px_rgb(0_0_0/0.35)] backdrop-blur-md md:flex-row md:divide-x md:divide-y-0">
          {/* Glass reflection and gold glow along the bottom */}
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/12 via-transparent to-transparent" aria-hidden />
          <span className="pointer-events-none absolute bottom-0 left-1/2 h-[2px] w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-gold-300 to-transparent" aria-hidden />
          {facts.map(({ icon: Icon, label, value, note }) => (
            <div key={label} className="relative flex items-center gap-3 px-4 py-3 md:px-5 lg:px-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-white/30 bg-navy-950/50 text-gold-300 shadow-[inset_0_2px_6px_rgb(0_0_0/0.55),0_3px_8px_rgb(0_0_0/0.3)]">
                <Icon aria-hidden className="size-5" strokeWidth={1.7} />
              </span>
              <div className="leading-tight">
                <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.06em] text-globe-100/80">
                  {label}
                  {label !== 'Format' && <span className="sr-only"> (sample)</span>}
                </dt>
                <dd className="whitespace-nowrap text-[1.15rem] font-bold text-white md:text-[1.05rem] lg:text-[1.15rem]">{value}</dd>
                {note && <dd className="text-[0.76rem] font-medium text-globe-100/80">{note}</dd>}
              </div>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link to={sitePath('/paper-submission')} className={cn(ctaClass, ctaGold)}>
            <FileUp aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
            Submit Abstract / Paper
            <CircleArrowRight aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
          </Link>
          <Link to={sitePath('/registration?category=attendee#fees')} className={cn(ctaClass, ctaGlass)}>
            <Users aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
            Join as Attendee
            <CircleArrowRight aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
            <span className={ctaGlow} aria-hidden />
          </Link>
          <Link to={sitePath('/call-for-papers')} className={cn(ctaClass, ctaGlass)}>
            <FileText aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
            Call for Papers
            <CircleArrowRight aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
            <span className={ctaGlow} aria-hidden />
          </Link>
        </div>

        {/* ICF highlights (Organization Home page Details.docx banner pillars) */}
        <ul className="mt-10 grid max-w-5xl grid-cols-2 gap-y-6 lg:grid-cols-4 lg:divide-x lg:divide-white/25">
          {pillars.map((p, i) => {
            const Icon = pillarIcons[i];
            return (
              <li key={p} className="flex items-center gap-3 px-2 lg:justify-center lg:px-4">
                <Icon aria-hidden className="size-8 shrink-0 text-white/90" strokeWidth={1.5} />
                <span className="text-[0.98rem] font-semibold leading-snug text-white/90">{p}</span>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
