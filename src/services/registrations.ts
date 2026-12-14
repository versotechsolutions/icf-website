import { apiPost } from '@/services/api';

export interface RegistrationRequest {
  fullName: string;
  email: string;
  phoneCode: string;
  phone: string;
  country: string;
  institution: string;
  conferenceSlug: string;
  category: string;
  feePeriod: 'Pre-enrolment' | 'Standard';
  paperTitle: string;
  coAuthors: string;
  consent: boolean;
}

/** What the API saved. The amount comes from the database, not from the form. */
export interface RegistrationReceipt {
  reference: string;
  amount: number;
  category: string;
  conferenceAcronym: string;
}

export const submitRegistration = (request: RegistrationRequest) => apiPost<RegistrationReceipt>('/registrations', request);
