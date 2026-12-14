const maxNotes = 6;
const abbreviation = /(?:\.|\b(?:[a-z]|mr|mrs|ms|dr|prof|rev|st|vs|e\.g|i\.e))$/i;
const correction = /^\s*(?:but|however|instead|actually|that (?:is|was) (?:not|false|wrong))\b/i;
const ignored = new Set((
  'the and but for are was were has have had here there all you your our they them their ' +
  'that this these those with from into its what how when why where who which can could ' +
  'would should just like really about very much well yes okay right now then also going ' +
  'thank thanks everyone everybody good morning welcome testing check one two three hello friends umm uhh'
).split(' '));

type Excerpt = { text: string; terms: string[] };

// Keep sentence boundaries independent of line wrapping and speech recognition chunks.
// A short transcript without punctuation can stand alone. Never cut a longer one to fit.
function* sentences(transcript: string) {
  let start = 0;
  let scanned = 0;
  let quoted = false;
  for (const end of transcript.matchAll(/[.!?]["”’')\]]*(?=\s|$)/g)) {
    const offset = end.index;
    if (end[0] === '.' && abbreviation.test(transcript.slice(Math.max(start, offset - 8), offset))) continue;
    const next = offset + end[0].length;
    // Don't detach quoted sentences from the person the speaker attributes them to.
    if ((transcript.slice(scanned, next).match(/["“”]/g)?.length ?? 0) % 2) quoted = !quoted;
    scanned = next;
    if (quoted) continue;
    // Keep a speaker's immediate correction with the claim it qualifies, or omit both.
    if (correction.test(transcript.slice(next, next + 36))) continue;
    yield transcript.slice(start, next).trim();
    start = next;
  }
  if (!start && !/["“”]/.test(transcript)) yield transcript.trim();
}

// Only normalized copies are used for ranking. Displayed notes are always exact,
// contiguous excerpts, never composed from separate clauses or from user writing.
export function automaticNotes(transcript: string): string[] {
  const candidates: Excerpt[] = [];
  const seen = new Set<string>();
  const frequency = new Map<string, number>();
  for (const text of sentences(transcript)) {
    if (text.length > 220 || /\.\.|…|[,;:\-–—]$/.test(text)) continue;
    if (/\b(?:and|but|if|because|that|the|to|with|for|of|or)[.!?]?$/i.test(text)) continue;
    const words = text.toLowerCase().replaceAll('’', "'").match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}]+)*/gu) ?? [];
    const key = words.join(' ');
    if (seen.has(key) || words.length > 38) continue;
    const terms = [...new Set(words.filter((word) => word.length > 2 && !ignored.has(word) && /\p{L}/u.test(word)))];
    if (terms.length < 3) continue;
    seen.add(key);
    candidates.push({ text, terms });
    for (const term of terms) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }

  // Cover the beginning, middle and end without letting a repeated opening dominate.
  // Prefer recurring topics and explicit points, reducing the weight of terms already shown.
  const count = Math.min(maxNotes, candidates.length);
  const covered = new Set<string>();
  const notes: string[] = [];
  for (let section = 0; section < count; section++) {
    const first = Math.floor(section * candidates.length / count);
    const limit = Math.floor((section + 1) * candidates.length / count);
    let best = candidates[first];
    let bestScore = -1;
    for (let i = first; i < limit; i++) {
      const { text, terms } = candidates[i];
      const weight = terms.reduce((total, term) =>
        total + (covered.has(term) ? 0 : Math.min(4, frequency.get(term)!)), 0);
      const cue = /\b(in summary|(?:main|first|second|third|final) (?:point|idea|lesson|takeaway))\b/i.test(text);
      const score = weight / Math.max(6, terms.length) + (cue ? 1 : 0);
      if (score > bestScore) {
        best = candidates[i];
        bestScore = score;
      }
    }
    notes.push(best.text);
    for (const term of best.terms) covered.add(term);
  }
  return notes;
}
