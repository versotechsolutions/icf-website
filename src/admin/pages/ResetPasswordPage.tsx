import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { ApiError } from '@/services/api';
import { resetPassword } from '@/services/admin';
import { useForm } from '@/hooks/useForm';
import { Button } from '@/components/ui/Button';
import { AuthLayout, FormError } from '../components/AuthLayout';
import { PasswordField, newPasswordRules } from '../components/PasswordField';

/** Opened from the emailed link. The token follows "#", so it is never sent to a server in the page address. */
export default function ResetPasswordPage() {
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token') ?? '';
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({ newPassword: '', repeatPassword: '' }, newPasswordRules);
  const submit = form.handleSubmit(async (v) => {
    setSaving(true);
    setError('');
    try {
      await resetPassword(token, v.newPassword);
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError) form.reject(err.fields);
      setError(err instanceof ApiError ? err.message : 'Your password could not be changed. Check your internet connection and try again.');
    } finally {
      setSaving(false);
    }
  });

  return (
    <AuthLayout title="Choose a new password" intro="Use at least 8 characters.">
      {done ? (
        <p role="status" className="mt-6 rounded-[var(--radius-md)] border border-success/30 bg-success/5 px-4 py-3 text-ink/85">
          Your password has been changed. Sign in with the new one.
        </p>
      ) : (
        <form noValidate onSubmit={submit} className="mt-6 space-y-5">
          <PasswordField label="New password" autoComplete="new-password" {...form.field('newPassword')} />
          <PasswordField label="Repeat new password" autoComplete="new-password" {...form.field('repeatPassword')} />
          {error && <FormError>{error}</FormError>}
          <Button type="submit" size="lg" className="w-full" disabled={saving}>
            <LockKeyhole aria-hidden className="size-4" />
            {saving ? 'Saving…' : 'Save new password'}
          </Button>
        </form>
      )}
      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-globe-700">
        <Link to="/admin/login" className="hover:underline">
          {done ? 'Sign in' : 'Back to sign in'}
        </Link>
        {!done && (
          <Link to="/admin/forgot-password" className="hover:underline">
            Send a new link
          </Link>
        )}
      </div>
    </AuthLayout>
  );
}
