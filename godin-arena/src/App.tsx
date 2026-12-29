import React, { useEffect, useRef, useState } from 'react';
import { Trophy, Users, Home, Gamepad2, Download } from 'lucide-react';
import { supabase } from './lib/supabase';
import { BastaRound, countOnlinePlayers, useRoomRealtime } from './hooks/useRoomRealtime';
import { GameId, getGodinLevel, roundPoints, weightedAverageScore } from './lib/scoring';
import { loadDictionary } from './lib/dictionary';
import BastaGame from './components/BastaGame';
import GesturesGame from './components/GesturesGame';
import TriviaGame from './components/TriviaGame';
import MusicGame from './components/MusicGame';

const LETTERS = 'ABCDEFGHIJKLMNÑOPQRSTUVXYZ';
const MAX_PLAYERS = 10;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export default function App() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [screen, setScreen] = useState<'join' | 'dashboard' | GameId>('join');

  const [roomCode, setRoomCode] = useState('OFICINA1');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);

  const [nickname, setNickname] = useState('');
  const [roleArea, setRoleArea] = useState('');
  const [funFact, setFunFact] = useState('');
  const [consentCamera, setConsentCamera] = useState(false);

  const [joining, setJoining] = useState(false);
  const [round, setRound] = useState<BastaRound | null>(null);
  const lastRoundId = useRef<string | null>(null);
  const [gamePoints, setGamePoints] = useState<Record<GameId, number>>({
    basta: 0,
    gestures: 0,
    trivia: 0,
    music: 0,
  });
  const pointsRef = useRef(gamePoints);
  const [roster, setRoster] = useState<any[]>([]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const code = roomCode.trim().toUpperCase();
  const {
    onlineIds,
    latestRound,
    closings,
    participants,
    entries,
    startRound,
    joinRound,
    submitAnswers,
    triggerCountdown,
  } = useRoomRealtime(code, playerId);

  const enterRound = (next: BastaRound) => {
    lastRoundId.current = next.id;
    setRound(next);
    setScreen('basta');
  };

  // Cuando alguien inicia Basta, quien esté en el inicio entra con la misma letra.
  // A quien esté en otro juego no se le interrumpe.
  useEffect(() => {
    if (!latestRound || round || screen !== 'dashboard') return;
    // Con la cuenta atrás en marcha ya no se entra: la ronda está por puntuarse.
    if (latestRound.id === lastRoundId.current || closings[latestRound.id]) return;
    enterRound(latestRound);
    joinRound(latestRound.id);
  }, [latestRound, round, screen]);

  const refreshRoster = async (rId: string) => {
    const { data } = await supabase.from('players').select('*').eq('room_id', rId);
    if (data) setRoster(data);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim() || !code || joining) return;
    setJoining(true);
    try {
      await joinRoom();
    } finally {
      setJoining(false);
    }
  };

  const joinRoom = async () => {
    let { data: room } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (!room) {
      const { data: created, error } = await supabase
        .from('rooms')
        .insert({ code, status: 'lobby' })
        .select()
        .single();
      room = created;
      if (error) {
        // Otra persona pudo crear la misma sala en ese instante: se usa la suya.
        const { data: existing } = await supabase
          .from('rooms')
          .select('*')
          .eq('code', code)
          .maybeSingle();
        if (!existing) return alert(error.message);
        room = existing;
      }
    }

    if ((await countOnlinePlayers(code)) >= MAX_PLAYERS) {
      return alert(`Sala llena (máx. ${MAX_PLAYERS} jugadores).`);
    }

    const { data: player, error: pErr } = await supabase
      .from('players')
      .insert({
        room_id: room.id,
        nickname: nickname.trim(),
        role_area: roleArea || 'General',
        icebreaker_answers: { funFact },
        consent_camera: consentCamera,
      })
      .select()
      .single();

    if (pErr) return alert(pErr.message);

    setRoomId(room.id);
    setPlayerId(player.id);
    await refreshRoster(room.id);
    loadDictionary().catch(() => {}); // Se adelanta la descarga; Basta reintenta si falla.
    setScreen('dashboard');
  };

  const openGame = async (game: GameId) => {
    if (!roomId) return;
    if (game === 'basta') {
      if (round) return setScreen('basta');
      const next = {
        id: crypto.randomUUID(),
        letter: LETTERS[Math.floor(Math.random() * LETTERS.length)],
      };
      enterRound(next);
      startRound(next);
    }
    await supabase.from('rooms').update({ status: 'playing', active_game: game }).eq('id', roomId);
    if (game === 'basta') return;
    await refreshRoster(roomId);
    setScreen(game);
  };

  const addPoints = async (game: GameId, pts: number) => {
    const current = pointsRef.current;
    const updated = { ...current, [game]: roundPoints((current[game] || 0) + pts) };
    const total = roundPoints(Object.values(updated).reduce((a, b) => a + b, 0));
    pointsRef.current = updated;
    setGamePoints(updated);

    if (playerId && roomId) {
      await supabase
        .from('players')
        .update({ session_points: total, game_points: updated })
        .eq('id', playerId);
      await supabase.from('rooms').update({ status: 'review' }).eq('id', roomId);
      await refreshRoster(roomId);
    }
  };

  const finishGame = async (game: GameId, pts: number) => {
    await addPoints(game, pts);
    setScreen('dashboard');
  };

  const closeRound = () => {
    setRound(null);
    setScreen((current) => (current === 'basta' ? 'dashboard' : current));
  };

  const totalPoints = roundPoints(Object.values(gamePoints).reduce((a, b) => a + b, 0));
  const avgScore = weightedAverageScore(gamePoints);
  const level = getGodinLevel(totalPoints);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col max-w-md mx-auto pb-20">
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-indigo-400">Godín Arena</h1>
          <p className="text-[11px] text-slate-400">Sala {code}</p>
        </div>
        <div className="flex items-center gap-2">
          {installPrompt && (
            <button onClick={() => installPrompt.prompt()} className="flex items-center gap-1 text-xs bg-indigo-600 px-2.5 py-1.5 rounded-lg">
              <Download className="w-3.5 h-3.5" /> Instalar
            </button>
          )}
          <div className="flex items-center gap-1 text-xs bg-slate-900 px-2.5 py-1.5 rounded-lg">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            {Math.max(1, onlineIds.length)}/{MAX_PLAYERS}
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-4">
        {screen === 'join' && (
          <form onSubmit={handleJoin} className="bg-slate-900 p-5 rounded-2xl space-y-3">
            <h2 className="text-base font-semibold">Rompehielos de entrada</h2>
            <input className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-sm" placeholder="Código de sala" value={roomCode} onChange={(e) => setRoomCode(e.target.value)} />
            <input className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-sm" placeholder="Tu apodo" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
            <input className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-sm" placeholder="Área / Puesto" value={roleArea} onChange={(e) => setRoleArea(e.target.value)} />
            <input className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-sm" placeholder="Snack favorito / dato curioso" value={funFact} onChange={(e) => setFunFact(e.target.value)} />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={consentCamera} onChange={(e) => setConsentCamera(e.target.checked)} />
              Acepto cámara para Caras y Gestos
            </label>
            <button disabled={joining} className="w-full py-3 rounded-xl bg-indigo-600 font-semibold text-sm disabled:opacity-50">
              {joining ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        )}

        {screen === 'dashboard' && (
          <>
            <div className="bg-slate-900 p-4 rounded-2xl space-y-1">
              <div className="text-xs text-slate-400">Tu nivel</div>
              <div className="text-lg font-bold" style={{ color: level.color }}>{level.title}</div>
              <div className="flex items-center justify-between pt-1">
                <span className="flex items-center gap-1.5 text-amber-400 font-bold text-xl">
                  <Trophy className="w-5 h-5" /> {totalPoints} pts
                </span>
                <span className="text-xs text-slate-400">Promedio: {avgScore}/100</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => openGame('basta')} className="p-4 rounded-2xl bg-indigo-600 text-left">
                <div className="font-bold text-sm">Basta</div>
                <div className="text-[11px] text-indigo-100">{round ? 'Ronda en curso' : `Pts: ${gamePoints.basta}`}</div>
              </button>
              <button onClick={() => openGame('gestures')} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-left">
                <div className="font-bold text-sm">Caras y gestos</div>
                <div className="text-[11px] text-slate-400">Pts: {gamePoints.gestures}</div>
              </button>
              <button onClick={() => openGame('trivia')} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-left">
                <div className="font-bold text-sm">Trivias</div>
                <div className="text-[11px] text-slate-400">Pts: {gamePoints.trivia}</div>
              </button>
              <button onClick={() => openGame('music')} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-left">
                <div className="font-bold text-sm">Adivina la canción</div>
                <div className="text-[11px] text-slate-400">Pts: {gamePoints.music}</div>
              </button>
            </div>
          </>
        )}

        {/* Sigue montado al ir a otra pantalla para no perder las respuestas de la ronda. */}
        {playerId && round && (
          <div className={screen === 'basta' ? '' : 'hidden'}>
            <BastaGame
              key={round.id}
              letter={round.letter}
              playerId={playerId}
              closesAt={closings[round.id] ?? null}
              entries={entries[round.id] ?? {}}
              waitingFor={(participants[round.id] ?? []).filter((id) => onlineIds.includes(id))}
              onTrigger10s={() => triggerCountdown(round.id)}
              onSubmit={(answers) => submitAnswers(round.id, { playerId, nickname, answers })}
              onScored={(pts) => {
                addPoints('basta', pts);
                if (screen !== 'basta') closeRound();
              }}
              onClose={closeRound}
            />
          </div>
        )}

        {screen === 'gestures' && (
          <GesturesGame consentCamera={consentCamera} onFinish={(pts) => finishGame('gestures', pts)} />
        )}

        {screen === 'trivia' && (
          <TriviaGame players={roster} playerId={playerId} onlineIds={onlineIds} onFinish={(pts) => finishGame('trivia', pts)} />
        )}

        {screen === 'music' && (
          <MusicGame onFinish={(pts) => finishGame('music', pts)} />
        )}
      </main>

      {screen !== 'join' && (
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-slate-900 border-t border-slate-800 grid grid-cols-2 py-2">
          <button onClick={() => setScreen('dashboard')} className="flex flex-col items-center text-xs text-slate-300">
            <Home className="w-5 h-5 mb-0.5" /> Inicio
          </button>
          <button onClick={() => openGame('basta')} className="flex flex-col items-center text-xs text-indigo-400">
            <Gamepad2 className="w-5 h-5 mb-0.5" /> Basta rápido
          </button>
        </nav>
      )}
    </div>
  );
}