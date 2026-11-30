import { AppError } from '../../core/errors.js';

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
export function normalizeForMatch(_text: string): string {
  // STUB (Segment 3A): implemented by 3B.
  throw new AppError('NOT_IMPLEMENTED');
}
