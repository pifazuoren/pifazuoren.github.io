import { useEffect, useRef, useState } from 'react';

export type MusicState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

const title = 'Gymnopédie No. 1';

/** One native player for the persistent desktop; no source is assigned before a user action. */
export function useSiteMusic() {
  const audio = useRef<HTMLAudioElement>(null);
  const wantsPlayback = useRef(false);
  const attempt = useRef(0);
  const mounted = useRef(true);
  const [state, setState] = useState<MusicState>('idle');
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    mounted.current = true;
    const player = audio.current;
    return () => {
      mounted.current = false;
      wantsPlayback.current = false;
      attempt.current += 1;
      player?.pause();
      if (player?.hasAttribute('src')) {
        player.removeAttribute('src');
        player.load();
      }
    };
  }, []);

  function fail() {
    if (!mounted.current) return;
    wantsPlayback.current = false;
    attempt.current += 1;
    audio.current?.pause();
    setState('error');
    setAnnouncement(`Music could not play. Open Special and choose Retry ${title}.`);
  }

  function toggle() {
    const player = audio.current;
    if (!player) return;
    if (wantsPlayback.current || !player.paused) {
      wantsPlayback.current = false;
      attempt.current += 1;
      player.pause();
      setState('paused');
      setAnnouncement(`${title} paused.`);
      return;
    }

    const request = ++attempt.current;
    wantsPlayback.current = true;
    setState('loading');
    setAnnouncement(`Loading ${title}.`);
    player.volume = 0.18;
    if (!player.hasAttribute('src')) player.src = import.meta.env.BASE_URL + 'audio/gymnopedie-no-1.mp3';
    else if (player.error) player.load();

    // Keep play() in the original pointer/keyboard activation, including retries.
    void player.play().catch(() => {
      if (request === attempt.current && wantsPlayback.current && mounted.current) fail();
    });
  }

  function playing() {
    if (!mounted.current) return;
    if (!wantsPlayback.current) { audio.current?.pause(); return; }
    setState('playing');
    setAnnouncement(`Playing ${title}.`);
  }

  function paused() {
    if (!mounted.current || !audio.current?.paused) return;
    wantsPlayback.current = false;
    attempt.current += 1;
    setState(previous => previous === 'idle' || previous === 'error' ? previous : 'paused');
  }

  function waiting() {
    if (mounted.current && wantsPlayback.current) setState('loading');
  }

  const label = `${state === 'error' ? 'Retry' : state === 'playing' || state === 'loading' ? 'Pause' : state === 'paused' ? 'Resume' : 'Play'} ${title}`;
  return { audio, state, label, announcement, toggle, playing, paused, waiting, fail };
}
