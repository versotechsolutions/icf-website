import { useState } from 'react';
import { BellRing, CheckCircle2, Loader2, Send } from 'lucide-react';
import { useEventSite } from '@/hooks/useEventSite';
import { useForm } from '@/hooks/useForm';
import { sendFailure, sendMessage } from '@/services/messages';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SendError } from '@/components/forms/SendError';
import { TextField } from '@/components/forms/Fields';
import { email, phone, required } from '@/utils/validation';

/**
 * "Subscribe" button, kept in view on every event page by FloatingActions. Opens a popup asking for name, email and mobile; the details are
 * emailed to ICF support together with the conference and its event link.
 */
export function SubscribeButton() {
  const { conference, base } = useEventSite()!;
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sendError, setSendError] = useState('');
  const eventUrl = `${window.location.origin}${base}`;

  const form = useForm(
    { subName: '', subEmail: '', subMobile: '' },
    {
      subName: [required('your name')],
      subEmail: [required('your email address'), email],
      subMobile: [required('your mobile number'), phone],
    },
  );

  const close = () => {
    setOpen(false);
    setSentTo(null);
    setSendError('');
    form.reset();
  };

  const submit = form.handleSubmit(async (v) => {
    setSending(true);
    setSendError('');
    try {
      await sendMessage({ kind: 'subscribe', name: v.subName, email: v.subEmail, mobile: v.subMobile, conference: `${conference.acronym}: ${conference.title}`, eventUrl });
      setSentTo(v.subName);
    } catch (err) {
      const failure = sendFailure(err);
      form.reject({ subName: failure.fields.name, subEmail: failure.fields.email, subMobile: failure.fields.mobile });
      setSendError(failure.message);
    } finally {
      setSending(false);
    }
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gold-400 px-5 py-3 text-[0.95rem] font-bold text-navy-950 shadow-[var(--shadow-panel)] ring-2 ring-white transition-colors hover:bg-gold-300 sm:flex-none"
      >
        <BellRing aria-hidden className="size-[1.1rem]" />
        Subscribe
      </button>

      <Modal open={open} onClose={close} title={sentTo ? 'Thank you' : `Subscribe to ${conference.acronym}`}>
        {sentTo ? (
          <div role="status">
            <CheckCircle2 aria-hidden className="size-9 text-success" />
            <p className="mt-3 text-ink/85">
              Thank you, {sentTo}. You will receive updates about {conference.acronym} at {form.values.subEmail}.
            </p>
            <div className="mt-5 flex justify-end border-t border-rule pt-4">
              <Button onClick={close}>Close</Button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={submit} className="grid gap-4">
            <p className="text-sm text-muted">Get updates about {conference.title}. All fields are required.</p>
            <TextField label="Name" required autoComplete="name" {...form.field('subName')} />
            <TextField label="Email address" required type="email" autoComplete="email" {...form.field('subEmail')} />
            <TextField label="Mobile number" required type="tel" autoComplete="tel" placeholder="+91 98765 43210" {...form.field('subMobile')} />
            <SendError message={sendError} />
            <div className="flex justify-end border-t border-rule pt-4">
              <Button type="submit" disabled={sending}>
                {sending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Send aria-hidden className="size-4" />}
                {sending ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
