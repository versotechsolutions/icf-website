import { useEffect, useState } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { eventNav } from '@/data/site';
import { getConference } from '@/services/conferences';
import { EventSiteContext } from '@/hooks/useEventSite';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ScrollManager } from '@/components/layout/ScrollManager';
import { Container } from '@/components/ui/Container';
import { LoadError } from '@/components/ui/LoadError';
import { EventBrand, EventFooter, EventMasthead, EventUtilityBar } from '@/components/event/EventChrome';
import { EventBanner } from '@/components/event/EventBanner';
import { FloatingActions } from '@/components/event/FloatingActions';
import NotFoundPage from '@/pages/NotFoundPage';
import type { Conference } from '@/types';

/**
 * Each conference has its own event site at /event/<slug>, with the event header menu, event footer and
 * Quick Links described in Event Details page.docx, and the same conference banner on every page.
 * Pages inside it read the conference from EventSiteContext.
 */
export function EventSiteLayout() {
  const { slug = '' } = useParams();
  const { pathname } = useLocation();
  const [conference, setConference] = useState<Conference | null | undefined>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setConference(null);
    setFailed(false);
    getConference(slug).then(
      (c) => live && setConference(c),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [slug, attempt]);

  // Unknown conference: show the organisation site's "not found" page.
  if (conference === undefined)
    return (
      <div className="flex min-h-dvh flex-col">
        <Header />
        <main id="main" className="flex-1">
          <NotFoundPage />
        </main>
        <Footer />
      </div>
    );

  if (failed)
    return (
      <Container className="py-24">
        <LoadError onRetry={() => setAttempt((n) => n + 1)} />
      </Container>
    );

  if (conference === null)
    return (
      <Container className="py-24" aria-busy="true">
        <p className="text-muted">Loading conference…</p>
      </Container>
    );

  const base = `/event/${conference.slug}`;
  return (
    <EventSiteContext.Provider value={{ conference, base }}>
      {/* Bottom padding on phones keeps the footer clear of the floating action bar */}
      <div className="flex min-h-dvh flex-col pb-[4.25rem] sm:pb-0">
        <ScrollManager />
        <Header
          nav={eventNav(base)}
          homeTo={base}
          brand={<EventBrand conference={conference} base={base} />}
          utility={<EventUtilityBar base={base} />}
          masthead={<EventMasthead base={base} />}
        />
        <main id="main" className="flex-1">
          <EventBanner conference={conference} isHome={pathname.replace(/\/$/, '') === base} />
          <Outlet />
        </main>
        <EventFooter conference={conference} base={base} />
        <FloatingActions />
      </div>
    </EventSiteContext.Provider>
  );
}
