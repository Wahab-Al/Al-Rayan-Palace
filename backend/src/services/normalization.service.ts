/**
 * Normalizes a category value for matching against categoryAliases.
 *
 * Rules:
 * - Unicode NFKC normalization
 * - English letters lowercased
 * - Arabic text preserved as-is
 * - Leading/trailing whitespace trimmed
 * - Repeated whitespace collapsed to a single space
 */
export function normalizeCategoryValue(value: string): string {
  let normalized = value.normalize('NFKC');
  normalized = normalized.toLowerCase();
  normalized = normalized.trim();
  normalized = normalized.replace(/\s+/g, ' ');
  return normalized;
}
