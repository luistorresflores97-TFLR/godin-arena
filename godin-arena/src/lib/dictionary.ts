import lemasUrl from '../assets/rae/lemas.txt?url';

let cached: Promise<Set<string>> | null = null;

/** Descarga una sola vez la lista de palabras de la RAE. Si falla, se puede reintentar. */
export function loadDictionary(): Promise<Set<string>> {
  if (!cached) {
    cached = fetch(lemasUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Diccionario no disponible (${res.status})`);
        return res.text();
      })
      .then((text) => new Set(text.split('\n').filter(Boolean)))
      .catch((error) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}
