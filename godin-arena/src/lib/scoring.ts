export type GameId = 'basta' | 'gestures' | 'trivia' | 'music';

export const BASTA_CATEGORIES = [
  'nombre',
  'apellido',
  'ciudad',
  'cosa',
  'animal',
  'fruta',
] as const;

export interface BastaPlayerEntry {
  playerId: string;
  nickname: string;
  answers: Record<string, string>;
}

// La RAE no recoge nombres propios, así que estas categorías se validan aparte.
const PROPER_NAME_CATEGORIES = new Set<string>(['nombre', 'apellido', 'ciudad']);

const WORD_POINTS = 10;

export type BastaStatus = 'unique' | 'shared' | 'empty' | 'wrong_letter' | 'invalid';

export interface BastaCell {
  word: string;
  points: number;
  status: BastaStatus;
}

export interface BastaResult {
  totals: Record<string, number>;
  cells: Record<string, Record<string, BastaCell>>;
}

export const roundPoints = (n: number) => Math.round(n * 100) / 100;

/** Minúsculas y sin acentos, pero conservando la ñ, que es otra letra. */
export const norm = (s: string) =>
  s
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'ñ')
    .replace(/\s+/g, ' ');

/**
 * Busca la entrada del diccionario de una palabra ya normalizada. El diccionario solo
 * lista la forma base, así que se prueban también el singular y el masculino.
 */
export function findLemma(word: string, dictionary: Set<string>): string | null {
  const singulars = [word];
  if (word.endsWith('ces')) singulars.push(`${word.slice(0, -3)}z`);
  if (word.endsWith('s')) singulars.push(word.slice(0, -1));
  if (word.endsWith('es')) singulars.push(word.slice(0, -2));

  const candidates = [...singulars];
  for (const form of singulars) {
    if (form.endsWith('a')) candidates.push(`${form.slice(0, -1)}o`);
    if (/[rnslz]a$/.test(form)) candidates.push(form.slice(0, -1));
  }
  return candidates.find((c) => c.length > 1 && dictionary.has(c)) ?? null;
}

const looksLikeProperName = (word: string) =>
  word.length > 1 &&
  /^[a-zñ]+(?:[ '.-]+[a-zñ]+)*$/.test(word) &&
  /[aeiouy]/.test(word) &&
  !/(.)\1\1/.test(word);

/** Devuelve la clave con la que se comparan palabras iguales, o el motivo del 0. */
function checkAnswer(letter: string, category: string, raw: string, dictionary: Set<string>) {
  const word = norm(raw);
  if (!word) return { status: 'empty' as const };
  if (!word.startsWith(norm(letter))) return { status: 'wrong_letter' as const };
  const key = PROPER_NAME_CATEGORIES.has(category)
    ? looksLikeProperName(word) && word
    : findLemma(word, dictionary);
  return key ? { key } : { status: 'invalid' as const };
}

/**
 * Palabra válida: 10 puntos. Si varias personas ponen la misma en una categoría,
 * se reparten esos 10. Vacía, con otra letra o no válida: 0.
 */
export function scoreBastaRound(
  letter: string,
  entries: BastaPlayerEntry[],
  dictionary: Set<string>
): BastaResult {
  const totals: BastaResult['totals'] = {};
  const cells: BastaResult['cells'] = {};
  for (const e of entries) {
    totals[e.playerId] = 0;
    cells[e.playerId] = {};
  }

  for (const cat of BASTA_CATEGORIES) {
    const sameWord = new Map<string, string[]>();
    for (const e of entries) {
      const word = (e.answers[cat] || '').trim();
      const { key, status } = checkAnswer(letter, cat, word, dictionary) as {
        key?: string;
        status?: BastaStatus;
      };
      cells[e.playerId][cat] = { word, points: 0, status: status ?? 'unique' };
      if (key) sameWord.set(key, [...(sameWord.get(key) ?? []), e.playerId]);
    }
    for (const ids of sameWord.values()) {
      const points = roundPoints(WORD_POINTS / ids.length);
      for (const id of ids) {
        cells[id][cat].points = points;
        cells[id][cat].status = ids.length > 1 ? 'shared' : 'unique';
        totals[id] = roundPoints(totals[id] + points);
      }
    }
  }
  return { totals, cells };
}

export function getGodinLevel(points: number) {
  if (points < 100) return { title: 'Becario en Apuros', color: '#64748b' };
  if (points < 250) return { title: 'Godín de Planta', color: '#0ea5e9' };
  if (points < 450) return { title: 'Godín Senior', color: '#8b5cf6' };
  return { title: 'Jefe de la Oficina', color: '#f59e0b' };
}

export function weightedAverageScore(gamePoints: Record<GameId, number>) {
  // Normalización simple (tope de referencia 100 pts por juego para ponderar equitativamente)
  const vals = (['basta', 'gestures', 'trivia', 'music'] as GameId[]).map((g) =>
    Math.min(100, ((gamePoints[g] || 0) / 100) * 100)
  );
  return Number((vals.reduce((a, b) => a + b, 0) / 4).toFixed(1));
}