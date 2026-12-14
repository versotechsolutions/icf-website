import { useState } from 'react';
import { CheckCircle2, MessageSquare, Send } from 'lucide-react';
import { useForm } from '@/hooks/useForm';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SendError } from '@/components/forms/SendError';
import { sendFailure, sendMessage } from '@/services/messages';
import { TextAreaField, TextField } from '@/components/forms/Fields';
import { email, maxLength, minLength, phone, required } from '@/utils/validation';

/** Small floating "Enquiry" button (home page) that opens a quick enquiry popup. The enquiry is emailed to ICF support. */
export function EnquiryButton() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const form = useForm(
    { enqName: '', enqMobile: '', enqEmail: '', enqMessage: '' },
    {
      enqName: [required('your name')],
      enqMobile: [required('your mobile number'), phone],
      enqEmail: [required('your email address'), email],
      enqMessage: [required('your enquiry'), minLength(10, 'Your enquiry'), maxLength(1000, 'Your enquiry')],
    },
  );

  const close = () => {
    setOpen(false);
    setSent(false);
    setSendError('');
    form.reset();
  };

  const submit = form.handleSubmit(async (v) => {
    setSending(true);
    setSendError('');
    try {
      await sendMessage({ kind: 'enquiry', name: v.enqName, mobile: v.enqMobile, email: v.enqEmail, message: v.enqMessage });
      setSent(true);
    } catch (err) {
      const failure = sendFailure(err);
      form.reject(failure.fields);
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
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-panel)] ring-1 ring-gold-400/60 transition-colors hover:bg-navy-800"
        aria-haspopup="dialog"
      >
        <MessageSquare aria-hidden className="size-4 text-gold-300" />
        Enquiry
      </button>

      <Modal open={open} onClose={close} title={sent ? 'Thank you' : 'Send an enquiry'}>
        {sent ? (
          <div role="status">
            <CheckCircle2 aria-hidden className="size-9 text-success" />
            <p className="mt-3 text-ink/85">
              Thank you, {form.values.enqName}. Your enquiry has been sent. We will reply to {form.values.enqEmail}.
            </p>
            <div className="mt-5 flex justify-end border-t border-rule pt-4">
              <Button onClick={close}>Close</Button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={submit} className="grid gap-4">
            <TextField label="Name" required autoComplete="name" {...form.field('enqName')} />
            <TextField label="Mobile number" required type="tel" autoComplete="tel" placeholder="+91 98765 43210" {...form.field('enqMobile')} />
            <TextField label="Email address" required type="email" autoComplete="email" {...form.field('enqEmail')} />
            <TextAreaField label="Enquiry message" required rows={4} {...form.field('enqMessage')} />
            <SendError message={sendError} />
            <div className="flex justify-end border-t border-rule pt-4">
              <Button type="submit" disabled={sending}>
                <Send aria-hidden className="size-4" />
                {sending ? 'Sending…' : 'Submit'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
