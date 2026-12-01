/**
 * The ONLY normalisation used to compare a quote with a passage (Q55, docs/design/llm.md §5),
 * applied identically to both texts:
 *  1. Unicode NFC and lower case;
 *  2. runs of spaces and line breaks → one space, ends trimmed;
 *  3. typographic quotes and dashes → ASCII;
 *  4. PDF ligatures (ﬁ ﬂ ﬀ ﬃ ﬄ) → their letters;
 *  5. a word broken with a hyphen at the end of a line → the whole word;
 *  6. ş ţ (cedilla) → ș ț (comma).
 * Diacritics are NOT removed: "tara" does not match "țara". No fuzzy matching.
 */
export function normalizeForMatch(text: string): string {
  return (
    text
      .normalize('NFC')
      .toLowerCase()
      .replace(/[\ufb00-\ufb04]/g, (ligature) => LIGATURES[ligature]!)
      .replace(/[„”“‟«»‹›]/g, '"')
      .replace(/[‘’‚‛]/g, "'")
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      // a hyphen directly before a line break, between two letters: the word was broken by the layout
      .replace(/(\p{L})-[ \t]*\r?\n\s*(\p{L})/gu, '$1$2')
      .replace(/ş/g, 'ș')
      .replace(/ţ/g, 'ț')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

const LIGATURES: Record<string, string> = {
  '\ufb00': 'ff',
  '\ufb01': 'fi',
  '\ufb02': 'fl',
  '\ufb03': 'ffi',
  '\ufb04': 'ffl',
};
