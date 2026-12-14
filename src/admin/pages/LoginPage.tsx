import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { ApiError } from '@/services/api';
import { signIn } from '@/services/admin';
import { useForm } from '@/hooks/useForm';
import { email, required } from '@/utils/validation';
import { TextField, CheckboxField } from '@/components/forms/Fields';
import { Button } from '@/components/ui/Button';
import { AuthLayout, FormError } from '../components/AuthLayout';
import { PasswordField } from '../components/PasswordField';

/** Admin sign-in screen. */
export default function LoginPage() {
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const form = useForm(
    { email: '', password: '', remember: 'false' },
    { email: [required('your email address'), email], password: [required('your password')], remember: [] },
  );
  const submit = form.handleSubmit(async (v) => {
    setSending(true);
    setError('');
    try {
      await signIn(v.email, v.password, v.remember === 'true');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'You could not be signed in. Check your internet connection and try again.');
      setSending(false);
    }
  });

  return (
    <AuthLayout title="Sign in" intro="Use your ICF administrator account.">
      <form noValidate onSubmit={submit} className="mt-6 space-y-5">
        <TextField label="Email address" required type="email" autoComplete="username" {...form.field('email')} />
        <PasswordField label="Password" autoComplete="current-password" {...form.field('password')} />
        <div className="flex items-center justify-between gap-4">
          <CheckboxField id="f-remember" name="remember" label="Keep me signed in" checked={form.values.remember === 'true'} onChange={form.field('remember').onChange} />
          <Link to="/admin/forgot-password" className="text-sm font-semibold text-globe-700 hover:underline">
            Forgot password?
          </Link>
        </div>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" size="lg" className="w-full" disabled={sending}>
          <LockKeyhole aria-hidden className="size-4" />
          {sending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-globe-700 hover:underline">
        Back to the website
      </Link>
    </AuthLayout>
  );
}
