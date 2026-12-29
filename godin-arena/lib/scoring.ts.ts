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

const norm = (s: string) =>
  s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function scoreBastaRound(letter: string, entries: BastaPlayerEntry[]) {
  const target = norm(letter);
  const scores: Record<string, number> = {};
  entries.forEach((e) => (scores[e.playerId] = 0));

  for (const cat of BASTA_CATEGORIES) {
    const map = new Map<string, string[]>();
    for (const e of entries) {
      const val = norm(e.answers[cat] || '');
      if (!val || !val.startsWith(target)) continue;
      const arr = map.get(val) ?? [];
      arr.push(e.playerId);
      map.set(val, arr);
    }
    for (const ids of map.values()) {
      const share = Number((10 / ids.length).toFixed(2));
      ids.forEach((id) => (scores[id] = (scores[id] ?? 0) + share));
    }
  }
  return scores;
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