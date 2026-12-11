/** ILIKE pattern for "contains", with the user's own % and _ treated as plain characters. */
export const containsPattern = (keyword?: string) => (keyword ? `%${keyword.replace(/[\\%_]/g, '\\$&')}%` : null);
