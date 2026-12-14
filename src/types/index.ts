export type Continent =
  | 'Africa'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'South America'
  | 'Oceania';

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  slug: string;
  continent: Continent;
}

export interface Topic {
  slug: string;
  name: string;
  subtopics: string[];
}

export type ConferenceMode = 'In person' | 'Hybrid' | 'Online';
export type ConferenceStatus = 'Published' | 'Draft' | 'Pending' | 'Completed';

export interface Conference {
  id: string;
  slug: string;
  title: string;
  acronym: string;
  topicSlug: string;
  countryCode: string;
  city: string;
  /** ISO date (yyyy-mm-dd). */
  startDate: string;
  endDate: string;
  /** Last day (ISO) of each registration fee period. */
  registrationDeadlines?: { pre: string; standard: string } | null;
  /** Fees of this conference in US dollars. */
  fees?: RegistrationFee[];
  mode: ConferenceMode;
  status: ConferenceStatus;
  featured?: boolean;
  venueName?: string | null;
  /** One address line per row. */
  venueAddress?: string | null;
  venueStatus?: 'Tentative' | 'Confirmed';
  venueMapUrl?: string | null;
  aboutTitle?: string;
  /** "About the conference" text; paragraphs are separated by a blank line. */
  description?: string;
  /** Page sections published in ICF Admin > Conference content. */
  content?: ConferenceContent;
}

export interface ConferenceContent {
  highlights?: { items: LabelledText[] };
  programme?: { intro: string | null; highlights: string[] };
  seo?: ConferenceSeo;
}

export interface ConferenceSeo {
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  ogTitle: string | null;
  canonicalUrl: string | null;
  robots: 'index, follow' | 'noindex, nofollow';
  twitterCard: 'summary_large_image' | 'summary';
}

/** Filter options and counts based on the conferences currently listed. */
export interface ConferenceFacets {
  months: string[]; // yyyy-mm
  countries: Country[];
  /** Number of conferences by topic slug. */
  topics: Record<string, number>;
}

export interface ConferenceQuery {
  keyword?: string;
  topic?: string;
  country?: string;
  month?: string; // yyyy-mm
  continent?: string;
  page?: number;
  pageSize?: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface LabelledText {
  title: string;
  text: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface Award {
  slug: string;
  name: string;
  description: string[];
  benefits?: LabelledText[];
}

export interface RegistrationFee {
  category: string;
  preEnrolment: number;
  standard: number;
}

export interface ScheduleItem {
  time: string;
  session: string;
  kind: 'session' | 'break' | 'ceremony';
}

export interface NavItem {
  label: string;
  to: string;
  description?: string;
}

export interface NavGroup {
  label: string;
  to?: string;
  items?: NavItem[];
  /** Shown as a button instead of a plain menu link. */
  button?: boolean;
}
