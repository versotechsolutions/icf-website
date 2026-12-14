/** Website forms that the API emails to the ICF support inbox. */
import { ApiError, apiPost } from '@/services/api';

type Text = string | null;

export type WebsiteMessage =
  | {
      kind: 'contact';
      fullName: string;
      email: string;
      phone: Text;
      country: string;
      organisation: Text;
      subject: string;
      enquiryType: string;
      message: string;
      consent: boolean;
    }
  | { kind: 'enquiry'; name: string; mobile: string; email: string; message: string }
  | { kind: 'brochure'; name: string; email: string; phone: Text; institution: Text; conference: Text }
  | {
      kind: 'paper';
      fullName: string;
      email: string;
      phoneCode: Text;
      phone: Text;
      paperTitle: string;
      institution: string;
      conferenceName: string;
      conferenceDate: string;
      conferenceCity: string;
      conferenceCountry: string;
      presentationMode: string;
      fileName: string;
      /** The file's contents, base64 encoded. */
      fileData: string;
    }
  | {
      kind: 'subscribe';
      name: string;
      email: string;
      mobile: string;
      /** Conference short name and title, e.g. "ICICGB-26: International Conference on …" */
      conference: string;
      /** Full address of the conference's event site, picked up automatically from the page. */
      eventUrl: string;
    };

export const sendMessage = (message: WebsiteMessage) => apiPost<void>('/messages', message);

/** The message to show when sending failed, and the fields the API did not accept. */
export const sendFailure = (err: unknown) =>
  err instanceof ApiError
    ? { message: err.message, fields: err.fields }
    : { message: 'Your message could not be sent. Check your internet connection and try again.', fields: {} };

/** Reads a chosen file as base64, for sending inside a JSON request. */
export const readAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
