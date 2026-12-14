/** Shown under a form when the API could not send it. */
export function SendError({ message, className = '' }: { message: string; className?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className={`rounded-[var(--radius-md)] border border-danger/40 bg-danger/5 px-4 py-3 text-[0.95rem] text-danger ${className}`}>
      {message}
    </p>
  );
}
