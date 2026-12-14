import { useEffect, type ReactNode } from 'react';
import { OrbitLines } from '@/components/ui/OrbitLines';

/** Screen shared by sign-in, forgot password and reset password. */
export function AuthLayout({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | ICF Admin`;
  }, [title]);

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <OrbitLines animate className="absolute inset-0 h-full w-full" />
        <span className="relative inline-flex w-fit rounded-[var(--radius-md)] bg-white px-3 py-2">
          <img src="/images/icf-logo.webp" alt="International Conference Forum (ICF)" className="h-16 w-auto" />
        </span>
        <div className="relative max-w-md">
          <h1 className="text-h1 text-white">Conference administration</h1>
          <p className="mt-4 text-lg text-white/75">Manage conferences, registrations, payment status, notifications and conference page content.</p>
        </div>
        <p className="relative text-sm text-white/50">International Conference Forum (ICF)</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <img src="/images/icf-emblem.webp" alt="" className="h-12 w-auto lg:hidden" />
          <h2 className="mt-6 text-h2 lg:mt-0">{title}</h2>
          <p className="mt-2 text-muted">{intro}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-[var(--radius-md)] border border-danger/40 bg-danger/5 px-4 py-3 text-[0.95rem] text-danger">
      {children}
    </p>
  );
}
