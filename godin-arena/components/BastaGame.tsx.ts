import React, { useState } from 'react';
import { Timer } from 'lucide-react';
import { BASTA_CATEGORIES, scoreBastaRound } from '../lib/scoring';

interface Props {
  letter: string;
  playerId: string;
  nickname: string;
  countdown: number | null;
  onTrigger10s: () => Promise<void>;
  onFinish: (points: number) => void;
}

export default function BastaGame({
  letter,
  playerId,
  nickname,
  countdown,
  onTrigger10s,
  onFinish,
}: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const locked = countdown === 0;

  const handleSubmit = () => {
    const scores = scoreBastaRound(letter, [{ playerId, nickname, answers }]);
    onFinish(scores[playerId] ?? 0);
  };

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
          disabled={locked}
          placeholder={`${cat.toUpperCase()} con ${letter}...`}
          value={answers[cat] || ''}
          onChange={(e) => setAnswers({ ...answers, [cat]: e.target.value })}
          className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-sm disabled:opacity-50"
        />
      ))}

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onTrigger10s}
          disabled={countdown !== null}
          className="py-3 rounded-xl bg-amber-600 font-semibold text-sm disabled:opacity-50"
        >
          ¡Basta! (10s)
        </button>
        <button
          onClick={handleSubmit}
          className="py-3 rounded-xl bg-emerald-600 font-semibold text-sm"
        >
          Enviar
        </button>
      </div>
    </div>
  );
}