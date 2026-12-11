import { Loader2 } from 'lucide-react';

/** Placeholder cards shown while a conference list loads. */
export function ConferenceCardsLoading({ count }: { count: number }) {
  return (
    <div aria-hidden>
      <div className="flex justify-center pb-6 pt-2">
        <Loader2 className="size-8 animate-spin text-gold-500" strokeWidth={2.2} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex animate-pulse gap-4 rounded-[var(--radius-md)] bg-mist p-5">
            <div className="h-[5.5rem] w-[4.25rem] rounded-[var(--radius-sm)] bg-navy-100/70" />
            <div className="flex-1 space-y-2.5 pt-1">
              <div className="h-3.5 w-full rounded bg-navy-100/70" />
              <div className="h-3.5 w-4/5 rounded bg-navy-100/70" />
              <div className="mt-6 h-3 w-1/2 rounded bg-navy-100/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
