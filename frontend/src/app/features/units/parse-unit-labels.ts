const MAX_LABELS = 500;

/**
 * Expands a range token like "A1-A4" into ["A1", "A2", "A3", "A4"].
 * Both sides must share the same letter prefix and numeric suffix.
 */
function expandRangeToken(token: string): string[] | null {
  const match = token.trim().match(/^([A-Za-z]+)(\d+)\s*-\s*\1(\d+)$/);
  if (!match) return null;

  const prefix = match[1];
  const start = Number(match[2]);
  const end = Number(match[3]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null;
  if (end - start + 1 > MAX_LABELS) return null;

  const out: string[] = [];
  for (let n = start; n <= end; n++) {
    out.push(`${prefix}${n}`);
  }
  return out;
}

/**
 * Parses user input into distinct unit labels.
 * Accepts one label per line, comma/semicolon separation, or ranges like A1-A4.
 */
export function parseUnitLabels(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const push = (label: string) => {
    const trimmed = label.trim().slice(0, 50);
    if (!trimmed.length) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };

  for (const part of raw.split(/[\r\n,;]+/)) {
    const token = part.trim();
    if (!token.length) continue;

    const range = expandRangeToken(token);
    if (range) {
      for (const label of range) {
        if (out.length >= MAX_LABELS) return out;
        push(label);
      }
      continue;
    }

    if (out.length >= MAX_LABELS) return out;
    push(token);
  }

  return out;
}

/**
 * Generates block-style labels such as A1, A2, B1, B2 from block letters and a unit count.
 * Example: blocks ["A", "B"], unitsPerBlock 2 → A1, A2, B1, B2
 */
export function generateBlockUnitLabels(
  blocks: string[],
  unitsPerBlock: number,
): string[] {
  if (unitsPerBlock < 1 || unitsPerBlock > 99) return [];

  const seen = new Set<string>();
  const out: string[] = [];

  for (const block of blocks) {
    const prefix = block.trim().slice(0, 10);
    if (!prefix.length) continue;
    for (let unit = 1; unit <= unitsPerBlock; unit++) {
      if (out.length >= MAX_LABELS) return out;
      const label = `${prefix}${unit}`.slice(0, 50);
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(label);
    }
  }

  return out;
}

/** Parses block letters from input like "A, B, C" or "A B C". */
export function parseBlockLetters(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const letter = part.trim();
    if (!letter.length) continue;
    const key = letter.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(letter);
  }
  return out;
}
