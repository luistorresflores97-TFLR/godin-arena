import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { BastaPlayerEntry } from '../lib/scoring';

export interface BastaRound {
  id: string;
  letter: string;
}

const COUNTDOWN_MS = 10_000;

/** Cuenta quién está conectado ahora mismo, no quién se registró alguna vez. */
export async function countOnlinePlayers(roomCode: string): Promise<number> {
  const channel = supabase.channel(`room:${roomCode}`);
  const count = await new Promise<number>((resolve) => {
    const timeout = window.setTimeout(() => resolve(0), 4000);
    channel
      .on('presence', { event: 'sync' }, () => {
        window.clearTimeout(timeout);
        resolve(Object.keys(channel.presenceState()).length);
      })
      .subscribe();
  });
  await supabase.removeChannel(channel);
  return count;
}

export function useRoomRealtime(roomCode: string, playerId: string | null) {
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [latestRound, setLatestRound] = useState<BastaRound | null>(null);
  // Hora local de cierre por ronda, para que cada ronda tenga su propia cuenta atrás.
  const [closings, setClosings] = useState<Record<string, number>>({});
  // Quién juega cada ronda y qué respuestas ha enviado.
  const [participants, setParticipants] = useState<Record<string, string[]>>({});
  const [entries, setEntries] = useState<Record<string, Record<string, BastaPlayerEntry>>>({});
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const markClosing = (roundId: string) =>
    setClosings((prev) =>
      prev[roundId] ? prev : { ...prev, [roundId]: Date.now() + COUNTDOWN_MS }
    );

  const addParticipant = (roundId: string, id: string) =>
    setParticipants((prev) =>
      prev[roundId]?.includes(id) ? prev : { ...prev, [roundId]: [...(prev[roundId] ?? []), id] }
    );

  const addEntry = (roundId: string, entry: BastaPlayerEntry) =>
    setEntries((prev) => ({
      ...prev,
      [roundId]: { ...prev[roundId], [entry.playerId]: entry },
    }));

  useEffect(() => {
    if (!roomCode || !playerId) return;

    const channel = supabase.channel(`room:${roomCode}`, {
      config: { presence: { key: playerId } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        setOnlineIds(Object.keys(channel.presenceState()));
      })
      .on('presence', { event: 'leave' }, async ({ key }) => {
        const { data: room } = await supabase
          .from('rooms')
          .select('status')
          .eq('code', roomCode)
          .single();
        if (room?.status === 'playing') {
          await supabase
            .from('players')
            .update({ is_connected: false, session_points: 0 })
            .eq('id', key);
        }
      })
      .on('broadcast', { event: 'basta_start' }, ({ payload }) => {
        setLatestRound({ id: payload.id, letter: payload.letter });
        addParticipant(payload.id, payload.playerId);
      })
      .on('broadcast', { event: 'basta_join' }, ({ payload }) => {
        addParticipant(payload.roundId, payload.playerId);
      })
      .on('broadcast', { event: 'basta_answers' }, ({ payload }) => {
        addEntry(payload.roundId, payload.entry as BastaPlayerEntry);
      })
      .on('broadcast', { event: 'basta_countdown' }, ({ payload }) => {
        markClosing(payload.roundId as string);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [roomCode, playerId]);

  // El canal no devuelve los mensajes a quien los envía, así que el estado local
  // se actualiza aquí además de avisar al resto de la sala.
  const startRound = (round: BastaRound) => {
    if (!playerId) return;
    setLatestRound(round);
    addParticipant(round.id, playerId);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'basta_start',
      payload: { ...round, playerId },
    });
  };

  const joinRound = (roundId: string) => {
    if (!playerId) return;
    addParticipant(roundId, playerId);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'basta_join',
      payload: { roundId, playerId },
    });
  };

  const submitAnswers = (roundId: string, entry: BastaPlayerEntry) => {
    addEntry(roundId, entry);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'basta_answers',
      payload: { roundId, entry },
    });
  };

  const triggerCountdown = (roundId: string) => {
    if (closings[roundId]) return;
    markClosing(roundId);
    channelRef.current?.send({
      type: 'broadcast',
      event: 'basta_countdown',
      payload: { roundId },
    });
  };

  return {
    onlineIds,
    latestRound,
    closings,
    participants,
    entries,
    startRound,
    joinRound,
    submitAnswers,
    triggerCountdown,
  };
}
