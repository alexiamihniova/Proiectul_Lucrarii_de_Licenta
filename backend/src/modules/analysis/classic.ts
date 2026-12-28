import { normalizeForMatch } from './normalize.js';

/**
 * The classic fallback (docs/design/llm.md §8): no model, no quota. Pure functions over the
 * sentences of a document. EVERY result cites an exact sentence of the document: `quote` is
 * the text of one sentence, so source verification holds by construction (and still goes
 * through `verifySource`).
 *
 * Content (Segment 4) calls these through the analysis service and saves the results with
 * `origin = 'classic'`.
 */
export interface ClassicSentence {
  id: number;
  passageId: number;
  text: string;
}

export interface ClassicConcept {
  name: string;
  definition: string;
  /** The sentence that serves as the definition. */
  quote: string;
  passageIds: number[];
}

export interface ClassicMaterial {
  type: 'summary' | 'flashcard' | 'multiple_choice';
  statement: string;
  answer: string | null;
  options: string[] | null;
  passageId: number;
  /** A sentence of the document, character for character. */
  quote: string;
}

/**
 * Romanian function words (articles, pronouns, prepositions, conjunctions, auxiliaries, adverbs of
 * degree and frequency, fixed phrases such as "la fel"): never a term by themselves, and a name
 * made only of them is rejected. Compared in lower case. The list can grow; it is the first
 * thing to look at when a document gives a strange concept.
 */
const STOPWORDS = new Set(
  `a abia acea aceasta această aceea acei aceia acel acela acele acelea acelor acest acesta aceste acestea acestei
  acestor acestui acești aceștia aceeași aceleași acolo acum adesea adică ai aici al ale alt alta altă alte altei altfel
  altor altul am an apoi ar are as asa așa asemenea asta astfel asupra atât atunci au avea avem aveți avut așadar atât
  atâta atâția către bine cam cand când care carei căreia cărei cărui caror căror cat cât câte câți cate cati câtă căci
  ca ci că ceva cineva cu cum cumva da dacă daca dar de deasupra deci deja deoarece decât datorită din dintr dintre
  dinspre doar după dupa ea ei el ele era erau este esti ești față fara fără fel felul fi fie fiecare fii fiind fiindcă
  foarte fost fusese iar ii îi il îl in în însă insa înainte încă împotriva întotdeauna între intre într la le li lângă
  lor lui mai mereu mult multe multi mulți ne nici nimeni nimic niste niște noi nostru noastră noastre nu o oare or ori
  oricare orice oricine pana până pe per pentru peste poate pot potrivit prin printre privind putem puteți sa să sale
  sau se si și spre sub sunt suntem sunteți său săi te tocmai tot toate toți totul totuși tu un una unde unei unele
  uneori unor unui va vă vei veți voi vom vor vrea ți conform cadrul vederea deseori chiar iată
  `
    .trim()
    .split(/\s+/),
);

/** A name that is made only of function words says nothing. */
function onlyFunctionWords(name: string): boolean {
  const words = [...name.matchAll(WORD)].map((m) => m[0].toLowerCase());
  return words.length === 0 || words.every((word) => word.length < 3 || STOPWORDS.has(word));
}

const WORD = /\p{L}[\p{L}\p{N}-]*/gu;
/** "X este …", "X reprezintă …", "X înseamnă …", "X se numește …", "X constă în …" */
const DEFINITION =
  /^(.{2,80}?)\s+(este|reprezintă|reprezinta|înseamnă|inseamna|se numește|se numeste|constă în|consta in)\s+\S/iu;
const PRONOUN =
  /^(acesta|aceasta|acestea|aceștia|ea|el|ei|ele|asta|aceea|acela|ce|care|cine|este|sunt)\b/iu;
const MAX_CONCEPTS = 100;

interface Token {
  text: string;
  start: number;
  end: number;
  stop: boolean;
}

function tokensOf(text: string): Token[] {
  return [...text.matchAll(WORD)].map((m) => {
    const word = m[0];
    return {
      text: word,
      start: m.index!,
      end: m.index! + word.length,
      stop: word.length < 3 || STOPWORDS.has(word.toLowerCase()),
    };
  });
}

/** The term X of a definition sentence, or null. It is always the beginning of the sentence, verbatim. */
function definedTerm(sentence: string): string | null {
  const m = DEFINITION.exec(sentence);
  if (!m) return null;
  const term = m[1]!.trim();
  if (term.length < 3 || term.length > 80) return null;
  if (/[,;:()]/.test(term) || PRONOUN.test(term)) return null;
  const words = term.split(/\s+/);
  if (words.length > 6) return null;
  if (STOPWORDS.has(words[words.length - 1]!.toLowerCase())) return null;
  if (onlyFunctionWords(term)) return null;
  return term;
}

interface Candidate {
  key: string;
  name: string;
  score: number;
  /** Indexes of the sentences that contain the term, in document order. */
  inSentences: number[];
  /** Index of the sentence that defines it, when there is one. */
  definedIn: number | null;
}

/** Terms with their score: TF-IDF over sentences, plus a bonus for a defined term. */
function candidatesOf(sentences: ReadonlyArray<ClassicSentence>): Candidate[] {
  const total = sentences.length;
  const byKey = new Map<string, Candidate>();
  const add = (name: string, index: number, weight: number, defined: boolean) => {
    const key = normalizeForMatch(name);
    let candidate = byKey.get(key);
    if (!candidate) {
      candidate = { key, name, score: 0, inSentences: [], definedIn: null };
      byKey.set(key, candidate);
    }
    candidate.score += weight;
    if (!candidate.inSentences.includes(index)) candidate.inSentences.push(index);
    if (defined && candidate.definedIn === null) {
      candidate.definedIn = index;
      candidate.name = name; // the surface form of the defining sentence
    }
  };

  sentences.forEach((sentence, index) => {
    const defined = definedTerm(sentence.text);
    if (defined) add(defined, index, 5, true);
    const tokens = tokensOf(sentence.text);
    for (let at = 0; at < tokens.length; at++) {
      for (const length of [1, 2]) {
        const window = tokens.slice(at, at + length);
        if (window.length < length || window.some((t) => t.stop)) continue;
        if (length === 2 && window[1]!.start - window[0]!.end > 1) continue; // adjacent words only
        add(sentence.text.slice(window[0]!.start, window[window.length - 1]!.end), index, 1, false);
      }
    }
  });

  // IDF: a term in few sentences says more than one that is everywhere
  for (const candidate of byKey.values()) {
    const df = candidate.inSentences.length;
    candidate.score = candidate.score * Math.log(1 + total / df);
    // a single word that occurs once and is not defined is noise
  }
  return [...byKey.values()].filter(
    (c) => c.definedIn !== null || c.inSentences.length > 1 || c.key.includes(' '),
  );
}

/**
 * Term score (TF-IDF over sentences) and defined terms ("X este …"). At most `limit` concepts
 * (≤ 100). Deterministic. The name is a piece of the quoted sentence, character for character.
 */
export function classicExtractConcepts(
  sentences: ReadonlyArray<ClassicSentence>,
  options: { limit?: number } = {},
): ClassicConcept[] {
  const limit = Math.max(0, Math.min(options.limit ?? MAX_CONCEPTS, MAX_CONCEPTS));
  const ranked = candidatesOf(sentences)
    .filter((c) => c.name.length >= 3 && c.name.length <= 80 && !onlyFunctionWords(c.name))
    .sort((a, b) => b.score - a.score || a.inSentences[0]! - b.inSentences[0]!);
  const concepts: ClassicConcept[] = [];
  for (const candidate of ranked) {
    if (concepts.length >= limit) break;
    // the sentence that is the definition: the defining one, else the first that has the term
    const home = sentences[candidate.definedIn ?? candidate.inSentences[0]!]!;
    const passageIds = [
      ...new Set(candidate.inSentences.map((index) => sentences[index]!.passageId)),
    ];
    concepts.push({
      name: candidate.name,
      definition: shorten(home.text, 300),
      quote: home.text,
      passageIds: [home.passageId, ...passageIds.filter((id) => id !== home.passageId)],
    });
  }
  return concepts;
}

/** A definition longer than the column is cut at a word; the QUOTE is never cut. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`;
}

/** Definition sentences "X este …" / "X reprezintă …" → flashcards (statement: "Ce este X?"). */
export function classicFlashcards(sentences: ReadonlyArray<ClassicSentence>): ClassicMaterial[] {
  const seen = new Set<string>();
  const cards: ClassicMaterial[] = [];
  for (const sentence of sentences) {
    const term = definedTerm(sentence.text);
    if (!term) continue;
    const key = normalizeForMatch(term);
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({
      type: 'flashcard',
      statement: `Ce este ${term}?`,
      answer: sentence.text,
      options: null,
      passageId: sentence.passageId,
      quote: sentence.text,
    });
  }
  return cards;
}

/**
 * "Complete" questions: the term is removed from its sentence; the 3 distractors are terms of
 * OTHER concepts of the same document. A question is made only when the term really disappears
 * from the sentence and 3 distractors that are not in the sentence exist.
 */
export function classicCloze(
  sentences: ReadonlyArray<ClassicSentence>,
  concepts: ReadonlyArray<ClassicConcept>,
): ClassicMaterial[] {
  const questions: ClassicMaterial[] = [];
  concepts.forEach((concept, position) => {
    const sentence = sentences.find((s) => s.text === concept.quote);
    if (!sentence) return;
    const at = sentence.text.toLowerCase().indexOf(concept.name.toLowerCase());
    if (at < 0) return;
    const answer = sentence.text.slice(at, at + concept.name.length);
    const blanked = sentence.text.split(answer).join('_____');
    if (normalizeForMatch(blanked).includes(normalizeForMatch(answer))) return; // the term would show
    const sentenceKey = normalizeForMatch(sentence.text);
    const distractors: string[] = [];
    for (let step = 1; step < concepts.length && distractors.length < 3; step++) {
      const other = concepts[(position + step) % concepts.length]!.name;
      const key = normalizeForMatch(other);
      const taken = distractors.some((d) => normalizeForMatch(d) === key);
      if (key === normalizeForMatch(answer) || taken || sentenceKey.includes(key)) continue;
      distractors.push(other);
    }
    if (distractors.length < 3) return;
    const options = [...distractors];
    options.splice(position % 4, 0, answer); // the right answer is not always in the same place
    questions.push({
      type: 'multiple_choice',
      statement: `Completează: ${blanked}`,
      answer,
      options,
      passageId: sentence.passageId,
      quote: sentence.text,
    });
  });
  return questions;
}

/** The `count` sentences with the highest score, in the order of the document. */
export function classicSummary(
  sentences: ReadonlyArray<ClassicSentence>,
  count: number,
): ClassicMaterial[] {
  const total = sentences.length;
  const df = new Map<string, number>();
  const words = sentences.map((sentence) => {
    const terms = tokensOf(sentence.text)
      .filter((t) => !t.stop)
      .map((t) => normalizeForMatch(t.text));
    for (const term of new Set(terms)) df.set(term, (df.get(term) ?? 0) + 1);
    return terms;
  });
  const scored = sentences.map((sentence, index) => {
    const terms = words[index]!;
    const sum = terms.reduce((n, term) => n + Math.log(1 + total / df.get(term)!), 0);
    return { sentence, index, score: terms.length === 0 ? 0 : sum / Math.sqrt(terms.length) };
  });
  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, Math.max(0, count))
    .sort((a, b) => a.index - b.index)
    .map(({ sentence }) => ({
      type: 'summary' as const,
      statement: sentence.text,
      answer: null,
      options: null,
      passageId: sentence.passageId,
      quote: sentence.text,
    }));
}
