/** Conference data from the API. Public lists hold only published conferences that have not finished. */
import { ApiError, apiGet } from '@/services/api';
import { countryByCode } from '@/data/countries';
import type { Conference, ConferenceFacets, ConferenceQuery, Country, Paged } from '@/types';

/** The most the API returns in one page. */
const MAX_PAGE_SIZE = 50;

export const listConferences = (q: ConferenceQuery = {}) => apiGet<Paged<Conference>>('/conferences', { ...q });

/** Every listed conference, for the registration form's conference menu. */
export async function listAllConferences(): Promise<Conference[]> {
  const first = await listConferences({ pageSize: MAX_PAGE_SIZE });
  const rest = await Promise.all(
    Array.from({ length: first.totalPages - 1 }, (_, i) => listConferences({ page: i + 2, pageSize: MAX_PAGE_SIZE })),
  );
  return [first, ...rest].flatMap((r) => r.items);
}

/** Undefined when there is no public conference at this address. */
export async function getConference(slug: string): Promise<Conference | undefined> {
  try {
    return await apiGet<Conference>(`/conferences/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return undefined;
    throw err;
  }
}

/** Months, countries (A to Z) and subject counts of the listed conferences, for the search filters. */
export async function getConferenceFacets(): Promise<ConferenceFacets> {
  const { months, countries, topics } = await apiGet<{ months: string[]; countries: string[]; topics: Record<string, number> }>('/conference-facets');
  return {
    months,
    countries: countries
      .map((code) => countryByCode(code))
      .filter((c): c is Country => Boolean(c))
      .sort((a, b) => a.name.localeCompare(b.name)),
    topics,
  };
}
