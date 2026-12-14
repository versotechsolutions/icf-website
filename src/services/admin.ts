/** Admin requests. The session is an HttpOnly cookie, so the browser sends it by itself. */
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from '@/services/api';
import type { Conference, ConferenceSeo, ConferenceStatus, ConferenceMode, LabelledText, Paged, RegistrationFee } from '@/types';

export interface AdminUser {
  id: string;
  email: string;
  name: string;
}

export type RegistrationStatus = 'Confirmed' | 'Awaiting payment' | 'Cancelled';
export type PaymentStatus = 'Successful' | 'Pending' | 'Failed' | 'Refunded';

export interface AdminRegistration {
  id: string;
  ref: string;
  name: string;
  email: string;
  country: string;
  institution: string;
  conferenceSlug: string;
  conferenceAcronym: string;
  category: string;
  period: string;
  amount: number;
  status: RegistrationStatus;
  createdAt: string;
}

export interface AdminPayment {
  id: string;
  txn: string;
  regRef: string;
  name: string;
  region: 'Indian' | 'International';
  method: string;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface AdminSummary {
  registrations: { conferenceSlug: string; conferenceAcronym: string; category: string; status: RegistrationStatus; total: number }[];
  payments: Record<PaymentStatus, number>;
  /** Last six months (yyyy-mm), oldest first. */
  months: { month: string; total: number }[];
}

/** Every field an admin can set on a conference (the "Add conference" form and the Excel upload). */
export interface ConferenceInput {
  title: string;
  acronym: string;
  topicSlug: string;
  eventType: 'Conference' | 'Seminar' | 'Workshop' | 'Symposium';
  mode: ConferenceMode;
  countryCode: string;
  city: string;
  state: string | null;
  venueName: string | null;
  venueAddress: string | null;
  venueMapUrl: string | null;
  venueStatus: 'Tentative' | 'Confirmed';
  startDate: string;
  endDate: string;
  startTime: string;
  timezone: string;
  aboutTitle: string;
  description: string;
  earlyDeadline: string | null;
  finalDeadline: string | null;
  submissionDeadline: string | null;
  tags: string[];
  status: ConferenceStatus;
  featured: boolean;
  /** Left out: a new conference gets the standard ICF fees. */
  fees?: RegistrationFee[];
}

export type AdminConference = Conference & Omit<ConferenceInput, 'fees'> & { featured: boolean; isSample: boolean };

export interface ContentSections {
  highlights: { items: LabelledText[] };
  programme: { intro: string | null; highlights: string[] };
  seo: ConferenceSeo;
}
export type ContentSection = keyof ContentSections;
export interface SavedSection {
  section: ContentSection;
  content: ContentSections[ContentSection];
  status: 'Draft' | 'Published';
}

export interface EmailTemplate {
  id: string;
  name: string;
  trigger: string;
  subject: string;
  body: string;
  enabled: boolean;
}

export interface EmailNotification {
  id: string;
  template: string | null;
  to: string;
  subject: string;
  status: 'Queued' | 'Sent' | 'Failed';
  createdAt: string;
}

export type RegistrationFilters = { keyword?: string; conference?: string; category?: string; status?: string };
export type PaymentFilters = { conference?: string; status?: string; region?: string };
type Page = { page?: number; pageSize?: number };

/** A session that has ended sends the admin back to the sign-in page. */
async function signedIn<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) window.location.replace('/admin/login');
    throw err;
  }
}

export const signIn = (email: string, password: string, remember: boolean) => apiPost<AdminUser>('/admin/login', { email, password, remember });
export const signOut = () => apiPost<void>('/admin/logout', {});
export const getAdmin = () => signedIn(apiGet<AdminUser>('/admin/me'));

export const changePassword = (currentPassword: string, newPassword: string) => signedIn(apiPut<void>('/admin/password', { currentPassword, newPassword }));
export const requestPasswordReset = (email: string) => apiPost<void>('/admin/password/forgot', { email });
export const resetPassword = (token: string, newPassword: string) => apiPost<void>('/admin/password/reset', { token, newPassword });

export const getSummary = () => signedIn(apiGet<AdminSummary>('/admin/summary'));
export const listRegistrations = (q: RegistrationFilters & Page) => signedIn(apiGet<Paged<AdminRegistration>>('/admin/registrations', q));
export const listPayments = (q: PaymentFilters & Page) => signedIn(apiGet<Paged<AdminPayment>>('/admin/payments', q));
export const markPaymentReceived = (id: string) => signedIn(apiPatch<AdminPayment>(`/admin/payments/${id}/status`, { status: 'Successful' }));

const listConferences = (q: Page) => signedIn(apiGet<Paged<AdminConference>>('/admin/conferences', q));
export const getConference = (id: string) => signedIn(apiGet<AdminConference>(`/admin/conferences/${id}`));
export const createConference = (input: ConferenceInput) => signedIn(apiPost<AdminConference>('/admin/conferences', input));
/** All or nothing: one rejected conference cancels the whole upload. */
export const createConferences = (conferences: ConferenceInput[]) => signedIn(apiPost<AdminConference[]>('/admin/conferences/bulk', { conferences }));
export const updateConference = (id: string, changes: Partial<ConferenceInput>) => signedIn(apiPatch<AdminConference>(`/admin/conferences/${id}`, changes));
export const deleteConference = (id: string) => signedIn(apiDelete<void>(`/admin/conferences/${id}`));

export const listContent = (conferenceId: string) => signedIn(apiGet<SavedSection[]>(`/admin/conferences/${conferenceId}/content`));
export const saveContent = <S extends ContentSection>(conferenceId: string, section: S, content: ContentSections[S], status: 'Draft' | 'Published') =>
  signedIn(apiPut<SavedSection[]>(`/admin/conferences/${conferenceId}/content/${section}`, { content, status }));

export const listTemplates = () => signedIn(apiGet<EmailTemplate[]>('/admin/email-templates'));
export const updateTemplate = (t: EmailTemplate) => signedIn(apiPut<EmailTemplate>(`/admin/email-templates/${t.id}`, { subject: t.subject, body: t.body, enabled: t.enabled }));
/** Sends the template as typed (saved or not) to the signed-in admin, with example values. */
export const sendTestEmail = (t: EmailTemplate) => signedIn(apiPost<void>(`/admin/email-templates/${t.id}/test`, { subject: t.subject, body: t.body, enabled: t.enabled }));
export const listNotifications = (q: Page) => signedIn(apiGet<Paged<EmailNotification>>('/admin/email-notifications', q));

/** Every row of a list, for CSV downloads. */
async function allPages<T>(list: (page: Page) => Promise<Paged<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const result = await list({ page, pageSize: 200 });
    rows.push(...result.items);
    totalPages = result.totalPages;
  }
  return rows;
}
export const allRegistrations = (q: RegistrationFilters = {}) => allPages((page) => listRegistrations({ ...q, ...page }));
export const allPayments = (q: PaymentFilters = {}) => allPages((page) => listPayments({ ...q, ...page }));
export const allConferences = () => allPages(listConferences);
