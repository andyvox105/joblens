/**
 * Parse a string or number into a positive integer, or return null if invalid.
 */
export function parsePositiveInt(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

/**
 * Return the URL if it uses http/https, otherwise "#".
 */
export function safeExternalUrl(url: string | null | undefined): string {
  if (!url) return "#";
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "#";
}
