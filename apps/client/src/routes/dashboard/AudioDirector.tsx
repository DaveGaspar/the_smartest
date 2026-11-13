import type { Cue, PublicState } from '@smartest/shared';
import { useEffect, useRef, useState } from 'react';
import { mediaUrl } from '@/lib/api';
import { serverNow } from '@/lib/clock';
import { sfx } from '@/lib/sfx';
import { getActiveSocket } from '@/store/surface';

/** Optional looping music files (only used if they exist in public/sfx/). */
const MUSIC = { lobby: '/sfx/music-lobby.mp3', r2: '/sfx/music-r2.mp3' } as const;

function useFileExists(url: string): boolean {
  const [exists, setExists] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(url, { method: 'HEAD' })
      .then((r) => alive && setExists(r.ok && (r.headers.get('content-type')?.includes('audio') ?? false)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [url]);
  return exists;
}

/** Plays question audio (admin-controlled), SFX cues, countdown ticks and optional music. Dashboard only. */
export function AudioDirector({ state, enabled }: { state: PublicState | null; enabled: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const musicRef = useRef<HTMLAudioElement>(null);
  const lobbyMusic = useFileExists(MUSIC.lobby);
  const r2Music = useFileExists(MUSIC.r2);
  const v = state?.volume ?? { master: 0.9, music: 0.5, sfx: 0.8, muted: false };

  // SFX volume follows the admin.
  useEffect(() => sfx.setVolume(v.master * v.sfx, v.muted), [v.master, v.sfx, v.muted]);

  // Cues from the server.
  useEffect(() => {
    const socket = getActiveSocket();
    if (!socket) return;
    const onCue = (cue: Cue) => {
      if (enabled) sfx.play(cue.name);
    };
    socket.on('cue', onCue);
    return () => {
      socket.off('cue', onCue);
    };
  }, [enabled]);

  // Countdown ticks in the last 5 seconds.
  const timer = state?.timer;
  useEffect(() => {
    if (!enabled || !timer?.running || timer.deadline === null) return;
    const deadline = timer.deadline;
    let last = -1;
    const id = setInterval(() => {
      const left = Math.ceil((deadline - serverNow()) / 1000);
      if (left !== last && left >= 1 && left <= 5) sfx.play('tick');
      last = left;
    }, 100);
    return () => clearInterval(id);
  }, [enabled, timer?.id, timer?.running, timer?.deadline]);

  // Question audio, driven by the admin through the server.
  const audio = state?.audio;
  const src = audio?.src ? mediaUrl(audio.src) : null;
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audio) return;
    el.volume = v.muted ? 0 : Math.min(1, v.master);
  }, [audio, v.master, v.muted]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !src || !audio) return;
    el.currentTime = audio.startSec ?? 0;
    if (audio.playing && enabled) void el.play().catch(() => undefined);
    // Restart whenever the server bumps restartSeq.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, audio?.restartSeq, enabled]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !src) return;
    if (audio?.playing && enabled) void el.play().catch(() => undefined);
    else el.pause();
  }, [audio?.playing, audio?.seq, src, enabled]);

  const reportEnded = () => {
    const el = audioRef.current;
    el?.pause();
    if (audio) getActiveSocket()?.emit('dashboard:audioEnded', audio.restartSeq);
  };

  // Background music: lobby, and during round 2 turns.
  const phase = state?.phase;
  const musicSrc = phase === 'LOBBY' && lobbyMusic ? MUSIC.lobby : phase === 'R2_TURN' && state?.r2?.turn?.stage === 'running' && r2Music ? MUSIC.r2 : null;
  useEffect(() => {
    const el = musicRef.current;
    if (!el) return;
    el.volume = v.muted ? 0 : Math.min(1, v.master * v.music);
    if (musicSrc && enabled && !audio?.playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [musicSrc, enabled, v.master, v.music, v.muted, audio?.playing]);

  return (
    <>
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="auto"
          onTimeUpdate={(e) => {
            const end = audio?.endSec;
            if (end !== null && end !== undefined && e.currentTarget.currentTime >= end && !e.currentTarget.paused) reportEnded();
          }}
          onEnded={reportEnded}
        />
      )}
      {musicSrc && <audio ref={musicRef} src={musicSrc} loop preload="auto" />}
    </>
  );
}
