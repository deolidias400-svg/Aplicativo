import { useCallback, useEffect, useRef, useState } from 'react';
import { lookupArtistAndAlbum } from '../utils/artistLookup';
import { getCurrentProgram, RadioProgram } from '../utils/schedule';

export const STREAM_URL = 'https://stream.zeno.fm/wzcgaal0dnltv';
const ZENO_MOUNT_ID = 'wzcgaal0dnltv';
const STORAGE_VOLUME_KEY = 'intercontinental_volume';
const STORAGE_FAVORITE_KEY = 'intercontinental_favorite';
const STORAGE_HISTORY_KEY = 'intercontinental_history';
const STORAGE_LCD_KEY = 'intercontinental_lcd_theme';

export type LcdTheme = 'gold' | 'cyan' | 'emerald';

export interface TrackHistoryItem {
  id: string;
  title: string;
  artist: string;
  program: string;
  playedAt: string;
}

export interface TrackInfo {
  title: string;
  artist: string;
  album: string;
}

const DEFAULT_TRACK: TrackInfo = {
  title: 'Hits Internacionais',
  artist: 'Intercontinental Web Radio',
  album: 'Liquid Gold Selection',
};

interface CaptureStreamAudio extends HTMLAudioElement {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
}

export function useRadioPlayer(isOnline: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const useRealAudioRef = useRef(false);
  const shouldBePlayingRef = useRef(false);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [backgroundReady, setBackgroundReady] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VOLUME_KEY);
      return saved !== null ? Number(saved) : 85;
    } catch {
      return 85;
    }
  });
  const [lcdTheme, setLcdThemeState] = useState<LcdTheme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LCD_KEY) as LcdTheme | null;
      return saved === 'cyan' || saved === 'emerald' ? saved : 'gold';
    } catch {
      return 'gold';
    }
  });
  const [isFavorite, setIsFavorite] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_FAVORITE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [track, setTrack] = useState<TrackInfo>(DEFAULT_TRACK);
  const [artistImageUrl, setArtistImageUrl] = useState<string | null>(null);
  const [hasServerAlbum, setHasServerAlbum] = useState(false);
  const [scheduleInfo, setScheduleInfo] = useState<{ current: RadioProgram; next: RadioProgram }>(() =>
    getCurrentProgram()
  );
  const [history, setHistory] = useState<TrackHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as TrackHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  const [sleepMinutesRemaining, setSleepMinutesRemaining] = useState<number | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockSupported] = useState(() => typeof navigator !== 'undefined' && 'wakeLock' in navigator);

  // Refresh live program schedule every minute
  useEffect(() => {
    const id = window.setInterval(() => {
      setScheduleInfo(getCurrentProgram());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const setLcdTheme = useCallback((theme: LcdTheme) => {
    setLcdThemeState(theme);
    try {
      localStorage.setItem(STORAGE_LCD_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleFavorite = useCallback(() => {
    setIsFavorite((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_FAVORITE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Non-invasive spectrum tap: uses captureStream() when supported so OS background playback never suspends
  const setupNonInvasiveAnalyser = useCallback(() => {
    if (audioCtxRef.current || !audioRef.current) return;
    const audio = audioRef.current as CaptureStreamAudio;
    const captureFn = audio.captureStream || audio.mozCaptureStream;
    if (!captureFn) {
      useRealAudioRef.current = false;
      return;
    }

    try {
      const stream = captureFn.call(audio);
      if (!stream || stream.getAudioTracks().length === 0) {
        useRealAudioRef.current = false;
        return;
      }

      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;

      const ctx = new AudioContextClass();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      // Intentionally do NOT route back to ctx.destination so native <audio> handles background/Bluetooth output cleanly

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      useRealAudioRef.current = true;
    } catch {
      useRealAudioRef.current = false;
    }
  }, []);

  const attemptPlay = useCallback(
    async (forceFreshSource = false) => {
      const audio = audioRef.current;
      if (!audio) return;

      shouldBePlayingRef.current = true;
      setIsBuffering(true);
      setAutoplayBlocked(false);

      if (forceFreshSource) {
        audio.src = `${STREAM_URL}?t=${Date.now()}`;
        audio.load();
      }

      try {
        await audio.play();
        setupNonInvasiveAnalyser();
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume().catch(() => {});
        }
        setIsPlaying(true);
        setIsBuffering(false);
        setIsReconnecting(false);
        setBackgroundReady('mediaSession' in navigator);
      } catch {
        if (audio.hasAttribute('crossorigin')) {
          audio.removeAttribute('crossorigin');
          audio.src = `${STREAM_URL}?t=${Date.now()}`;
          audio.load();
          try {
            await audio.play();
            setIsPlaying(true);
            setIsBuffering(false);
            setIsReconnecting(false);
            return;
          } catch {
            // fall through
          }
        }
        setIsPlaying(false);
        setIsBuffering(false);
        setAutoplayBlocked(true);
      }
    },
    [setupNonInvasiveAnalyser]
  );

  const pause = useCallback(() => {
    const audio = audioRef.current;
    shouldBePlayingRef.current = false;
    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
    setIsBuffering(false);
    setIsReconnecting(false);
  }, []);

  const togglePlay = useCallback(async () => {
    if (isPlaying) {
      pause();
    } else {
      await attemptPlay(false);
    }
  }, [attemptPlay, isPlaying, pause]);

  const syncLive = useCallback(async () => {
    setIsReconnecting(true);
    await attemptPlay(true);
  }, [attemptPlay]);

  const setVolume = useCallback((nextVol: number) => {
    const clamped = Math.max(0, Math.min(100, nextVol));
    setVolumeState(clamped);
    try {
      localStorage.setItem(STORAGE_VOLUME_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    const audio = audioRef.current;
    if (audio) {
      audio.volume = clamped / 100;
      if (clamped > 0 && audio.muted) {
        audio.muted = false;
        setIsMuted(false);
      }
    }
  }, []);

  const adjustVolume = useCallback(
    (delta: number) => {
      setVolume(volume + delta);
    },
    [setVolume, volume]
  );

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !audio.muted;
    audio.muted = next;
    setIsMuted(next);
  }, []);

  // Support Siri Shortcuts / Google Assistant deep-link (?action=play or ?autoplay=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const autoplay = params.get('autoplay');
    if (action === 'play' || autoplay === '1') {
      void attemptPlay(false);
    }
  }, [attemptPlay]);

  // Initialize audio volume & stream resilience listeners for background playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume / 100;

    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setIsReconnecting(false);
      setAutoplayBlocked(false);
    };

    const handlePause = () => {
      // Sync UI if OS/Bluetooth headset paused the audio element externally
      if (!shouldBePlayingRef.current || audio.paused) {
        setIsPlaying(!audio.paused);
      }
    };

    const handleWaiting = () => {
      if (shouldBePlayingRef.current) {
        setIsBuffering(true);
      }
    };

    const scheduleReconnect = () => {
      if (!shouldBePlayingRef.current) return;
      setIsReconnecting(true);
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
      reconnectTimeoutRef.current = window.setTimeout(() => {
        if (shouldBePlayingRef.current && navigator.onLine) {
          void attemptPlay(true);
        }
      }, 3000);
    };

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('stalled', scheduleReconnect);
    audio.addEventListener('error', scheduleReconnect);

    return () => {
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('stalled', scheduleReconnect);
      audio.removeEventListener('error', scheduleReconnect);
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [attemptPlay, volume]);

  // Auto-reconnect when device regains Wi-Fi / 4G/5G connectivity
  useEffect(() => {
    if (isOnline && shouldBePlayingRef.current && !isPlaying) {
      void attemptPlay(true);
    }
  }, [isOnline, isPlaying, attemptPlay]);

  // Resume analyser visualization when returning from background to foreground
  useEffect(() => {
    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible' && audioCtxRef.current?.state === 'suspended' && isPlaying) {
        void audioCtxRef.current.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityResume);
    return () => document.removeEventListener('visibilitychange', handleVisibilityResume);
  }, [isPlaying]);

  // Zeno.FM Live Metadata SSE
  useEffect(() => {
    let evtSource: EventSource | null = null;
    try {
      evtSource = new EventSource(`https://api.zeno.fm/mounts/metadata/subscribe/${ZENO_MOUNT_ID}`);
      evtSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as { streamTitle?: string; album?: string };
          if (data?.streamTitle) {
            const fullTitle = data.streamTitle.trim();
            let parsedArtist = 'Intercontinental Web Radio';
            let parsedTitle = fullTitle;

            if (fullTitle.includes(' - ')) {
              const parts = fullTitle.split(' - ');
              parsedArtist = parts[0].trim() || 'Intercontinental Web Radio';
              parsedTitle = parts.slice(1).join(' - ').trim() || fullTitle;
            }

            const currentProg = getCurrentProgram().current;
            const rawAlbum = data.album?.trim() || '';
            const nextAlbum = rawAlbum || currentProg.name;

            setHasServerAlbum(Boolean(rawAlbum));
            setTrack({
              title: parsedTitle,
              artist: parsedArtist,
              album: nextAlbum,
            });

            setHistory((prev) => {
              if (prev[0]?.title === parsedTitle && prev[0]?.artist === parsedArtist) {
                return prev;
              }
              const now = new Date();
              const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
              const updated: TrackHistoryItem[] = [
                {
                  id: `${Date.now()}`,
                  title: parsedTitle,
                  artist: parsedArtist,
                  program: currentProg.name,
                  playedAt: timeStr,
                },
                ...prev,
              ].slice(0, 8);
              try {
                localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(updated));
              } catch {
                // ignore storage errors
              }
              return updated;
            });
          }
        } catch {
          // ignore malformed SSE packet
        }
      };
    } catch {
      // ignore SSE setup errors
    }

    return () => {
      evtSource?.close();
    };
  }, []);

  // Look up artist portrait / face photo and real album/disc name when track changes
  useEffect(() => {
    const controller = new AbortController();
    setArtistImageUrl(null);

    void lookupArtistAndAlbum(track.artist, track.title, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setArtistImageUrl(result.artistImageUrl);
      if (result.albumName && !hasServerAlbum) {
        setTrack((prev) => ({
          ...prev,
          album: result.albumName || prev.album,
        }));
      }
    });

    return () => controller.abort();
  }, [hasServerAlbum, track.artist, track.title]);

  // Media Session API for Background Playback, Lock Screen & Bluetooth Hardware Controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const artworkList: MediaImage[] = artistImageUrl
      ? [
          { src: artistImageUrl, sizes: '512x512', type: 'image/jpeg' },
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        ]
      : [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: `${track.album} · ${scheduleInfo.current.name}`,
      artwork: artworkList,
    });

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    navigator.mediaSession.setActionHandler('play', () => {
      void attemptPlay(false);
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      pause();
    });
    navigator.mediaSession.setActionHandler('stop', () => {
      pause();
    });
    navigator.mediaSession.setActionHandler('nexttrack', () => {
      void syncLive();
    });
  }, [artistImageUrl, attemptPlay, isPlaying, pause, scheduleInfo.current.name, syncLive, track]);

  // Sleep Timer countdown
  useEffect(() => {
    if (sleepMinutesRemaining === null) return;
    if (sleepMinutesRemaining <= 0) {
      pause();
      setSleepMinutesRemaining(null);
      return;
    }

    const timerId = window.setTimeout(() => {
      setSleepMinutesRemaining((prev) => (prev !== null ? prev - 1 : null));
    }, 60_000);

    return () => window.clearTimeout(timerId);
  }, [sleepMinutesRemaining, pause]);

  // Screen Wake Lock for Tablet / Bedside Console Mode
  const toggleWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return;
    if (wakeLockActive) {
      await wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }

    try {
      const sentinel = await navigator.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        setWakeLockActive(false);
        wakeLockRef.current = null;
      });
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockActive, wakeLockSupported]);

  useEffect(() => {
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && wakeLockActive && wakeLockSupported && !wakeLockRef.current) {
        try {
          const sentinel = await navigator.wakeLock.request('screen');
          wakeLockRef.current = sentinel;
        } catch {
          setWakeLockActive(false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void wakeLockRef.current?.release().catch(() => {});
    };
  }, [wakeLockActive, wakeLockSupported]);

  return {
    audioRef,
    analyserRef,
    freqDataRef,
    useRealAudioRef,
    isPlaying,
    isBuffering,
    isReconnecting,
    isMuted,
    backgroundReady,
    autoplayBlocked,
    volume,
    lcdTheme,
    isFavorite,
    track,
    artistImageUrl,
    currentProgram: scheduleInfo.current,
    nextProgram: scheduleInfo.next,
    history,
    sleepMinutesRemaining,
    wakeLockActive,
    wakeLockSupported,
    play: () => attemptPlay(false),
    pause,
    togglePlay,
    syncLive,
    setVolume,
    adjustVolume,
    toggleMute,
    setLcdTheme,
    toggleFavorite,
    setSleepMinutesRemaining,
    toggleWakeLock,
  };
}
