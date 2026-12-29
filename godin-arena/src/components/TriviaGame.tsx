import React, { useState } from 'react';

interface PlayerProfile {
  id: string;
  nickname: string;
  role_area: string;
  icebreaker_answers?: { funFact?: string };
}

const AREAS = ['Recursos Humanos', 'Logística', 'Dirección', 'Ventas', 'Sistemas', 'Finanzas'];

const shuffle = <T,>(items: T[]) =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

// Pregunta por alguien conectado que no seas tú; si juegas solo, por ti.
function buildQuestion(players: PlayerProfile[], playerId: string | null, onlineIds: string[]) {
  const others = players.filter((p) => p.id !== playerId && onlineIds.includes(p.id));
  const target = shuffle(others)[0] ??
    players.find((p) => p.id === playerId) ?? { nickname: 'Compañero', role_area: 'Ventas' };
  const wrong = AREAS.filter((a) => a.toLowerCase() !== target.role_area.trim().toLowerCase());
  return {
    target: target as Omit<PlayerProfile, 'id'>,
    options: shuffle([target.role_area, ...shuffle(wrong).slice(0, 3)]),
  };
}

export default function TriviaGame({
  players,
  playerId,
  onlineIds,
  onFinish,
}: {
  players: PlayerProfile[];
  playerId: string | null;
  onlineIds: string[];
  onFinish: (points: number) => void;
}) {
  const [{ target, options }] = useState(() => buildQuestion(players, playerId, onlineIds));
  const [picked, setPicked] = useState('');

  const confirm = () => {
    const pts = picked === target.role_area ? 30 : 0;
    onFinish(pts);
  };

  return (
    <div className="space-y-3">
      <div className="bg-slate-900 p-4 rounded-xl">
        <div className="text-xs text-amber-400">Trivia de oficina</div>
        <div className="font-bold mt-1">¿En qué área trabaja {target.nickname}?</div>
        {target.icebreaker_answers?.funFact && (
          <div className="text-xs text-slate-400 mt-1">Pista: {target.icebreaker_answers.funFact}</div>
        )}
      </div>

      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => setPicked(opt)}
          className={`w-full p-3 rounded-xl text-left text-sm border ${
            picked === opt ? 'bg-indigo-600 border-indigo-400' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {opt}
        </button>
      ))}

      <button onClick={confirm} className="w-full py-3 rounded-xl bg-emerald-600 font-semibold text-sm">
        Responder
      </button>
    </div>
  );
}