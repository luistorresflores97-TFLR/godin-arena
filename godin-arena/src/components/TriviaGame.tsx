import React, { useState } from 'react';

interface PlayerProfile {
  nickname: string;
  role_area: string;
  icebreaker_answers?: { funFact?: string };
}

export default function TriviaGame({
  players,
  onFinish,
}: {
  players: PlayerProfile[];
  onFinish: (points: number) => void;
}) {
  const target = players[0] || { nickname: 'Compañero', role_area: 'Ventas' };
  const [picked, setPicked] = useState('');

  const options = [target.role_area, 'Recursos Humanos', 'Logística', 'Dirección'];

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