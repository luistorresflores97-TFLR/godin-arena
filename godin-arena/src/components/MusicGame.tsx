import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';

const TRACKS = [
  { clue: 'Synth retro + "Friday" vibes de oficina', answer: 'Friday', options: ['Friday', 'Bohemian Rhapsody', 'Billie Jean'] },
  { clue: 'Guitarra clásica de café matutino', answer: 'Morning Mood', options: ['Morning Mood', 'Smells Like Teen Spirit', 'Shape of You'] },
];

export default function MusicGame({ onFinish }: { onFinish: (points: number) => void }) {
  const [track] = useState(() => TRACKS[Math.floor(Math.random() * TRACKS.length)]);
  const [selected, setSelected] = useState('');

  const playBeep = () => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    osc.frequency.value = 523.25;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  };

  return (
    <div className="space-y-3">
      <div className="bg-slate-900 p-4 rounded-xl space-y-2">
        <button onClick={playBeep} className="inline-flex items-center gap-2 text-xs bg-indigo-600 px-3 py-1.5 rounded-lg">
          <Volume2 className="w-4 h-4" /> Sonar pista
        </button>
        <div className="font-bold text-sm">{track.clue}</div>
      </div>

      {track.options.map((opt) => (
        <button
          key={opt}
          onClick={() => setSelected(opt)}
          className={`w-full p-3 rounded-xl text-left text-sm border ${
            selected === opt ? 'bg-indigo-600 border-indigo-400' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {opt}
        </button>
      ))}

      <button
        onClick={() => onFinish(selected === track.answer ? 25 : 0)}
        className="w-full py-3 rounded-xl bg-emerald-600 font-semibold text-sm"
      >
        Confirmar canción
      </button>
    </div>
  );
}