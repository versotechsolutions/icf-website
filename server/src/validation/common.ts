import { z } from 'zod';

export const text = (label: string, max = 200) =>
  z.string(`Enter ${label}.`).trim().min(1, `Enter ${label}.`).max(max, `Use ${max} characters or fewer.`);

/** Optional text: missing and empty values are both stored as NULL. */
export const optionalText = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .nullish()
    .transform((v) => v || null);

export const isoDate = (label: string) => z.iso.date(`Enter ${label} as YYYY-MM-DD.`);

export const optionalDate = z
  .union([z.literal(''), isoDate('the date')])
  .nullish()
  .transform((v) => v || null);

export const email = z.string('Enter an email address.').trim().max(254).pipe(z.email('Enter an email address in the format name@example.com.'));

export const uuidParam = z.object({ id: z.uuid('This is not a valid id.') });

export const paging = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(20),
};

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const paged = <T>(items: T[], total: number, page: number, pageSize: number): Paged<T> => ({
  items,
  total,
  page,
  pageSize,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});
