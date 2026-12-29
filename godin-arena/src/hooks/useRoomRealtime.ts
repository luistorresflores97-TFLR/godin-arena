import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useRoomRealtime(roomCode: string, playerId: string | null) {
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const timerRef = useRef<number | null>(null);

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
      .on('broadcast', { event: 'basta_countdown' }, ({ payload }) => {
        const closesAt = payload.closesAt as number;
        if (timerRef.current) window.clearInterval(timerRef.current);
        const tick = () => {
          const left = Math.max(0, Math.ceil((closesAt - Date.now()) / 1000));
          setCountdown(left);
          if (left <= 0 && timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
        };
        tick();
        timerRef.current = window.setInterval(tick, 250);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = channel;
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      supabase.removeChannel(channel);
    };
  }, [roomCode, playerId]);

  const triggerFirstFinish10s = async () => {
    await channelRef.current?.send({
      type: 'broadcast',
      event: 'basta_countdown',
      payload: { closesAt: Date.now() + 10_000 },
    });
  };

  return { onlineIds, countdown, triggerFirstFinish10s, setCountdown };
}