import type { ReactNode } from 'react';
import { Hourglass, Info } from 'lucide-react';
import { cn } from '@/utils/cn';

const tones = {
  pending: { icon: Hourglass, cls: 'border-navy-100 bg-navy-50 text-navy-800' },
  info: { icon: Info, cls: 'border-globe-600/25 bg-globe-100/60 text-navy-900' },
};

export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof tones;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const { icon: Icon, cls } = tones[tone];
  return (
    <div className={cn('flex gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-[0.92rem] leading-relaxed', cls, className)} role="note">
      <Icon aria-hidden className="mt-0.5 size-[1.125rem] shrink-0" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'mt-0.5', 'text-ink/85')}>{children}</div>
      </div>
    </div>
  );
}
