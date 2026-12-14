/** Admin requests. The session is an HttpOnly cookie, so the browser sends it by itself. */
import { ApiError, apiGet, apiPatch, apiPost, apiPut } from '@/services/api';
import type { Paged } from '@/types';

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
