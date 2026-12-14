import { useState } from 'react';
import { ApiError } from '@/services/api';
import { changePassword } from '@/services/admin';
import { useForm } from '@/hooks/useForm';
import { required } from '@/utils/validation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { FormError } from './AuthLayout';
import { PasswordField, newPasswordRules } from './PasswordField';
import { useToast } from './Toast';

export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const form = useForm(
    { currentPassword: '', newPassword: '', repeatPassword: '' },
    { currentPassword: [required('your current password')], ...newPasswordRules },
  );

  const close = () => {
    form.reset();
    setError('');
    onClose();
  };

  const submit = form.handleSubmit(async (v) => {
    setSaving(true);
    setError('');
    try {
      await changePassword(v.currentPassword, v.newPassword);
      toast('Your password has been changed.');
      close();
    } catch (err) {
      if (err instanceof ApiError) form.reject(err.fields);
      setError(err instanceof ApiError ? err.message : 'Your password could not be changed. Check your internet connection and try again.');
    } finally {
      setSaving(false);
    }
  });

  return (
    <Modal open={open} onClose={close} title="Change password">
      <form noValidate onSubmit={submit} className="space-y-5">
        <PasswordField label="Current password" autoComplete="current-password" {...form.field('currentPassword')} />
        <PasswordField label="New password" autoComplete="new-password" {...form.field('newPassword')} />
        <PasswordField label="Repeat new password" autoComplete="new-password" {...form.field('repeatPassword')} />
        <p className="text-sm text-muted">Use at least 8 characters. Other devices will be signed out.</p>
        {error && <FormError>{error}</FormError>}
        <div className="flex justify-end gap-2 border-t border-rule pt-4">
          <Button type="button" variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Change password'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
