import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { ApiError } from '@/services/api';
import { requestPasswordReset } from '@/services/admin';
import { useForm } from '@/hooks/useForm';
import { email, required } from '@/utils/validation';
import { TextField } from '@/components/forms/Fields';
import { Button } from '@/components/ui/Button';
import { AuthLayout, FormError } from '../components/AuthLayout';

/** Asks for a reset link. The reply is the same whether or not the account exists. */
export default function ForgotPasswordPage() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ email: '' }, { email: [required('your email address'), email] });
  const submit = form.handleSubmit(async (v) => {
    setSending(true);
    setError('');
    try {
      await requestPasswordReset(v.email);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The request could not be sent. Check your internet connection and try again.');
    } finally {
      setSending(false);
    }
  });

  return (
    <AuthLayout title="Forgot password" intro="Enter your administrator email address and we will send you a link to choose a new password.">
      {sent ? (
        <p role="status" className="mt-6 rounded-[var(--radius-md)] border border-success/30 bg-success/5 px-4 py-3 text-ink/85">
          If {form.values.email} is an administrator account, a link is on its way. It works once, for 30 minutes. Check the spam folder if you do not see it.
        </p>
      ) : (
        <form noValidate onSubmit={submit} className="mt-6 space-y-5">
          <TextField label="Email address" required type="email" autoComplete="username" {...form.field('email')} />
          {error && <FormError>{error}</FormError>}
          <Button type="submit" size="lg" className="w-full" disabled={sending}>
            <Mail aria-hidden className="size-4" />
            {sending ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      <Link to="/admin/login" className="mt-8 inline-block text-sm font-semibold text-globe-700 hover:underline">
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
