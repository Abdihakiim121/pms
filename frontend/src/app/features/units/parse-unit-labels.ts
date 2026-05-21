/**
 * Parses user input into distinct unit number strings.
 * Accepts one name per line, or names separated by commas or semicolons.
 */
export function parseUnitLabels(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\r\n,;]+/)) {
    const label = part.trim().slice(0, 50);
    if (!label.length) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}
