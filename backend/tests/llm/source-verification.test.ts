import { describe, expect, it } from 'vitest';
import { normalizeForMatch, verifySource } from '../../src/modules/analysis/service.js';

/**
 * RB1 and the one implementation of source verification (RF9, C2, C3; UC-17;
 * docs/design/llm.md §5). Normalisation: Q55, exactly the six transformations and nothing more.
 */
describe('normalizeForMatch (Q55)', () => {
  it('lower-cases and applies Unicode NFC', () => {
    expect(normalizeForMatch('CHEIA Primară')).toBe('cheia primară');
    // "ă" written as "a" + combining breve becomes the single character
    expect(normalizeForMatch('primar\u0061\u0306')).toBe('primar\u0103');
  });

  it('turns runs of spaces and line breaks into one space and trims the ends', () => {
    expect(normalizeForMatch('  cheia \n\n  primară\t unică \r\n')).toBe('cheia primară unică');
  });

  it('turns typographic quotes and dashes into ASCII', () => {
    expect(normalizeForMatch('„cheia” «primară» “unică” ‘a’ ’b’')).toBe(
      '"cheia" "primară" "unică" \'a\' \'b\'',
    );
    expect(normalizeForMatch('a – b — c − d')).toBe('a - b - c - d');
  });

  it('expands PDF ligatures into their letters', () => {
    expect(normalizeForMatch('deﬁniție')).toBe('definiție');
    expect(normalizeForMatch('ﬂux eﬀect oﬃce ﬄe')).toBe('flux effect office ffle');
  });

  it('joins a word broken with a hyphen at the end of a line, and only then', () => {
    expect(normalizeForMatch('infor-\nmație')).toBe('informație');
    expect(normalizeForMatch('infor-\r\nmație')).toBe('informație');
    expect(normalizeForMatch('model client-server')).toBe('model client-server');
    expect(normalizeForMatch('a - b')).toBe('a - b');
  });

  it('turns cedilla ş ţ into comma-below ș ț (same letter, other encoding)', () => {
    expect(normalizeForMatch('şi ţara Ş Ţ')).toBe('și țara ș ț');
  });

  it('does NOT remove diacritics: "tara" is not "țara"', () => {
    expect(normalizeForMatch('țara')).not.toBe(normalizeForMatch('tara'));
    expect(normalizeForMatch('țara')).toBe('țara');
  });

  it('is idempotent', () => {
    const text = '  „Deﬁniţia”\nin-\nformației – ş ';
    expect(normalizeForMatch(normalizeForMatch(text))).toBe(normalizeForMatch(text));
  });
});

const passages = [
  { id: 101, text: 'Cheia primară identifică în mod unic fiecare rând dintr-un tabel relațional.' },
  { id: 102, text: 'Operația JOIN combină rânduri din două tabele pe baza unei condiții comune.' },
  {
    id: 103,
    text: 'Normalizarea reduce redundanța și eli-\nmină anomaliile de actualizare. Ţara noastră.',
  },
];

describe('verifySource (C2 and C3)', () => {
  it('accepts a quote found in the indicated passage', () => {
    expect(
      verifySource({ passages, passageId: 101, quote: 'identifică în mod unic fiecare rând' }),
    ).toEqual({ c2: true, c3: true });
  });

  it('accepts a quote that differs only by case, spaces, quotes, ligatures, hyphenation and cedilla', () => {
    expect(verifySource({ passages, passageId: 101, quote: 'IDENTIFICĂ   în mod\nunic' }).c3).toBe(
      true,
    );
    expect(verifySource({ passages, passageId: 103, quote: 'elimină anomaliile' }).c3).toBe(true);
    expect(verifySource({ passages, passageId: 103, quote: 'țara noastră' }).c3).toBe(true);
  });

  it('a passage that does not exist: C2 = no, and then C3 = no', () => {
    expect(verifySource({ passages, passageId: 999, quote: 'identifică' })).toEqual({
      c2: false,
      c3: false,
    });
  });

  it('a passage of ANOTHER document is not "in the document" (C2 = no), even if the quote is real there', () => {
    const otherDocument = [{ id: 555, text: 'Cheia străină identifică un rând al altui student.' }];
    expect(verifySource({ passages, passageId: 555, quote: 'identifică un rând' })).toEqual({
      c2: false,
      c3: false,
    });
    // the same call made with the passages of the other document would accept it
    expect(
      verifySource({ passages: otherDocument, passageId: 555, quote: 'identifică un rând' }),
    ).toEqual({ c2: true, c3: true });
  });

  it('a quote that exists in ANOTHER passage of the same document is not found in the indicated one (C3 = no)', () => {
    expect(verifySource({ passages, passageId: 102, quote: 'identifică în mod unic' })).toEqual({
      c2: true,
      c3: false,
    });
  });

  it('a modified quote (one word changed) is not found', () => {
    expect(
      verifySource({ passages, passageId: 101, quote: 'identifică în mod dublu fiecare rând' }),
    ).toEqual({ c2: true, c3: false });
  });

  it('a paraphrased quote is not found', () => {
    expect(
      verifySource({
        passages,
        passageId: 101,
        quote: 'fiecare linie a unui tabel este identificată unic de cheia primară',
      }).c3,
    ).toBe(false);
  });

  it('diacritics are not forgiven: a quote without them is refused (Q55)', () => {
    expect(verifySource({ passages, passageId: 101, quote: 'identifica in mod unic' }).c3).toBe(
      false,
    );
    expect(verifySource({ passages, passageId: 101, quote: 'tabel relational' }).c3).toBe(false);
  });

  it('an empty quote, or one that is empty after normalisation, is not found', () => {
    expect(verifySource({ passages, passageId: 101, quote: '' }).c3).toBe(false);
    expect(verifySource({ passages, passageId: 101, quote: '   \n ' }).c3).toBe(false);
  });

  it('a quote with a PDF ligature matches the plain letters of the passage', () => {
    const doc = [{ id: 1, text: 'Un fișier conține o definiție clară.' }];
    expect(verifySource({ passages: doc, passageId: 1, quote: 'o deﬁniție clară' }).c3).toBe(true);
  });

  it('is pure: it does not change its input', () => {
    const copy = structuredClone(passages);
    verifySource({ passages, passageId: 101, quote: 'identifică' });
    expect(passages).toEqual(copy);
  });
});
