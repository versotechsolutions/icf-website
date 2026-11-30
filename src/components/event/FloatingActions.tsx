import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, UserPlus } from 'lucide-react';
import { useEventSite } from '@/hooks/useEventSite';
import { SubscribeButton } from '@/components/event/SubscribeButton';

/**
 * The event site's floating actions: "Complete Registration" above "Subscribe" in the bottom-right corner, or
 * side by side in a bar along the bottom on phones. Registration is left out on the registration page itself.
 */
export function FloatingActions() {
  const { base } = useEventSite()!;
  const { pathname } = useLocation();
  const onRegistration = pathname.startsWith(`${base}/registration`);

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 flex gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:flex-col sm:items-end sm:gap-3">
      {!onRegistration && (
        <Link
          to={`${base}/registration#fees`}
          title="View available registration categories"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-navy-900 px-5 py-3 text-[0.95rem] font-bold text-white shadow-[var(--shadow-panel)] ring-2 ring-gold-400 transition-colors hover:bg-navy-800 sm:flex-none"
        >
          <UserPlus aria-hidden className="size-[1.1rem] text-gold-300" />
          <span className="sm:hidden">Register</span>
          <span className="hidden sm:inline">Complete Registration</span>
          <ArrowRight aria-hidden className="size-[1.1rem]" />
        </Link>
      )}
      <SubscribeButton />
    </div>
  );
}
