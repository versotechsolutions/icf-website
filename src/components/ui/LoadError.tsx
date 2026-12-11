import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Shown in place of content that could not be loaded. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center py-16 text-center">
      <CloudOff aria-hidden className="size-12 text-gold-500" strokeWidth={1.3} />
      <p className="mt-5 text-h3">This information could not be loaded</p>
      <p className="mt-2 max-w-md text-muted">Check your internet connection and try again.</p>
      <Button variant="secondary" className="mt-6" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
