import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { TextField } from '@/components/forms/Fields';
import { minLength, required, type Rule } from '@/utils/validation';

/** Password input with a button that shows what was typed. */
export function PasswordField(props: ComponentProps<typeof TextField>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextField required {...props} type={show ? 'text' : 'password'} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-[2.1rem] rounded p-1.5 text-muted hover:text-navy-900" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

/** Rules for choosing a new password, typed twice. The API checks the length again. */
const matches: Rule = (v, all) => (v === all.newPassword ? null : 'The two passwords do not match.');
export const newPasswordRules = {
  newPassword: [required('a new password'), minLength(8, 'The password')],
  repeatPassword: [required('the new password again'), matches],
};
