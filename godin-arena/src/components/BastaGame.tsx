import React, { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import {
  BASTA_CATEGORIES,
  BastaCell,
  BastaPlayerEntry,
  BastaResult,
  scoreBastaRound,
} from '../lib/scoring';
import { loadDictionary } from '../lib/dictionary';

// Margen tras el cierre para que lleguen las respuestas de los demás.
const GRACE_MS = 3000;
// Tiempo mínimo de ronda, para que dé tiempo a que toda la sala entre.
const MIN_ROUND_MS = 2000;

interface Props {
  letter: string;
  playerId: string;
  closesAt: number | null;
  entries: Record<string, BastaPlayerEntry>;
  waitingFor: string[];
  onTrigger10s: () => void;
  onSubmit: (answers: Record<string, string>) => void;
  onScored: (points: number) => void;
  onClose: () => void;
}

export default function BastaGame({
  letter,
  playerId,
  closesAt,
  entries,
  waitingFor,
  onTrigger10s,
  onSubmit,
  onScored,
  onClose,
}: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [now, setNow] = useState(Date.now());
  const [startedAt] = useState(Date.now());
  const [dictionary, setDictionary] = useState<Set<string> | null>(null);
  const [dictionaryFailed, setDictionaryFailed] = useState(false);
  const [final, setFinal] = useState<{ players: BastaPlayerEntry[]; result: BastaResult } | null>(
    null
  );
  const scoredRef = useRef(false);

  const fetchDictionary = () => {
    setDictionaryFailed(false);
    loadDictionary().then(setDictionary, () => setDictionaryFailed(true));
  };
  useEffect(fetchDictionary, []);

  useEffect(() => {
    if (closesAt === null || final) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [closesAt, final]);

  const countdown =
    closesAt === null ? null : Math.min(10, Math.max(0, Math.ceil((closesAt - now) / 1000)));
  const locked = countdown === 0;
  const submitted = Boolean(entries[playerId]);

  // Al llegar a cero se envía lo que haya escrito cada quien.
  useEffect(() => {
    if (locked && !submitted) onSubmit(answers);
  }, [locked, submitted]);

  const everyoneSent = waitingFor.every((id) => entries[id]) && now - startedAt >= MIN_ROUND_MS;
  const timeIsUp = closesAt !== null && now >= closesAt + GRACE_MS;
  const ready = submitted && (everyoneSent || timeIsUp);

  useEffect(() => {
    if (!ready || !dictionary || scoredRef.current) return;
    scoredRef.current = true;
    const players = Object.values(entries);
    const result = scoreBastaRound(letter, players, dictionary);
    players.sort((a, b) => result.totals[b.playerId] - result.totals[a.playerId]);
    setFinal({ players, result });
    onScored(result.totals[playerId] ?? 0);
  }, [ready, dictionary]);

  if (final) {
    return <Results letter={letter} playerId={playerId} {...final} onClose={onClose} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center bg-slate-900 p-3 rounded-xl">
        <span className="font-bold">Basta — Letra {letter}</span>
        {countdown !== null && (
          <span className="flex items-center gap-1 bg-rose-600 px-3 py-1 rounded-full text-sm font-bold">
            <Timer className="w-4 h-4" /> {countdown}s
          </span>
        )}
      </div>

      {BASTA_CATEGORIES.map((cat) => (
        <input
          key={cat}
          disabled={locked || submitted}
          placeholder={`${cat.toUpperCase()} con ${letter}...`}
          value={answers[cat] || ''}
          maxLength={40}
          onChange={(e) => setAnswers({ ...answers, [cat]: e.target.value })}
          className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-sm disabled:opacity-50"
        />
      ))}

      {dictionaryFailed ? (
        <div className="bg-slate-900 p-3 rounded-xl text-sm flex items-center justify-between gap-3">
          No se pudo cargar el diccionario.
          <button onClick={fetchDictionary} className="px-3 py-2 rounded-lg bg-indigo-600 font-semibold">
            Reintentar
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-400">
          Cosa, animal y fruta: una sola palabra que esté en el diccionario de la RAE.
        </p>
      )}

      {submitted ? (
        <div className="py-3 text-center text-sm text-slate-300">Esperando a los demás…</div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onTrigger10s}
            disabled={countdown !== null}
            className="py-3 rounded-xl bg-amber-600 font-semibold text-sm disabled:opacity-50"
          >
            ¡Basta! (10s)
          </button>
          <button
            onClick={() => {
              onTrigger10s();
              onSubmit(answers);
            }}
            className="py-3 rounded-xl bg-emerald-600 font-semibold text-sm"
          >
            Enviar
          </button>
        </div>
      )}
    </div>
  );
}

const STATUS_LABEL: Record<BastaCell['status'], string> = {
  unique: '',
  shared: 'repetida',
  empty: '',
  wrong_letter: 'otra letra',
  invalid: 'no válida',
};

function Results({
  letter,
  playerId,
  players,
  result,
  onClose,
}: {
  letter: string;
  playerId: string;
  players: BastaPlayerEntry[];
  result: BastaResult;
  onClose: () => void;
}) {
  const name = (p: BastaPlayerEntry) => (p.playerId === playerId ? `${p.nickname} (tú)` : p.nickname);

  return (
    <div className="space-y-3">
      <div className="bg-slate-900 p-4 rounded-xl">
        <h2 className="font-bold">Resultados — Letra {letter}</h2>
        <ol className="mt-2 space-y-1">
          {players.map((p) => (
            <li key={p.playerId} className="flex justify-between gap-3 text-sm">
              <span className="truncate">{name(p)}</span>
              <span className="font-bold text-amber-400 shrink-0">{result.totals[p.playerId]} pts</span>
            </li>
          ))}
        </ol>
      </div>

      {BASTA_CATEGORIES.map((cat) => (
        <div key={cat} className="bg-slate-900 p-3 rounded-xl">
          <h3 className="text-xs text-indigo-400 capitalize">{cat}</h3>
          <ul className="mt-1 space-y-1">
            {players.map((p) => {
              const cell = result.cells[p.playerId][cat];
              return (
                <li key={p.playerId} className="flex items-baseline gap-2 text-sm">
                  <span className="w-24 shrink-0 truncate text-slate-400">{name(p)}</span>
                  <span className="flex-1 min-w-0 break-words">
                    {cell.word || <span className="text-slate-400">vacío</span>}
                    {STATUS_LABEL[cell.status] && (
                      <span className="text-xs text-slate-400"> · {STATUS_LABEL[cell.status]}</span>
                    )}
                  </span>
                  <span className={cell.points ? 'font-semibold text-emerald-400' : 'text-slate-400'}>
                    {cell.points}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <button onClick={onClose} className="w-full py-3 rounded-xl bg-emerald-600 font-semibold text-sm">
        Continuar
      </button>
    </div>
  );
}
