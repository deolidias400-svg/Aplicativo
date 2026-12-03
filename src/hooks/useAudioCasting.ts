import { useCallback, useEffect, useRef, useState } from 'react';
import { STREAM_URL, TrackInfo } from './useRadioPlayer';

export type CastProtocol = 'none' | 'google-cast' | 'remote-playback' | 'airplay' | 'bluetooth-sink';

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
  isBluetoothLikely: boolean;
}

interface ExtendedAudioElement extends HTMLAudioElement {
  webkitShowPlaybackTargetPicker?: () => void;
  webkitCurrentPlaybackTargetIsWireless?: boolean;
}

interface ExtendedMediaDevices extends MediaDevices {
  selectAudioOutput?: (options?: { deviceId?: string }) => Promise<MediaDeviceInfo>;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface CastFrameworkWindow extends Window {
  __onGCastApiAvailable?: (isAvailable: boolean) => void;
  cast?: {
    framework?: {
      CastContext: {
        getInstance: () => {
          setOptions: (opts: { receiverApplicationId: string; autoJoinPolicy: string }) => void;
          requestSession: () => Promise<void>;
          endCurrentSession: (stopCasting: boolean) => void;
          getCurrentSession: () => {
            getCastDevice: () => { friendlyName?: string };
            loadMedia: (req: unknown) => Promise<void>;
          } | null;
          addEventListener: (type: string, handler: () => void) => void;
          removeEventListener: (type: string, handler: () => void) => void;
        };
      };
      CastContextEventType?: {
        SESSION_STATE_CHANGED: string;
      };
    };
  };
  chrome?: {
    cast?: {
      AutoJoinPolicy?: { ORIGIN_SCOPED: string };
      media?: {
        DEFAULT_MEDIA_RECEIVER_APP_ID?: string;
        MediaInfo: new (contentId: string, contentType: string) => {
          streamType: string;
          metadata: unknown;
        };
        StreamType?: { LIVE: string };
        MusicTrackMediaMetadata: new () => {
          title: string;
          artist: string;
          albumName: string;
          images: { url: string }[];
        };
        LoadRequest: new (mediaInfo: unknown) => unknown;
      };
    };
  };
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface UseAudioCastingOptions {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isPlaying: boolean;
  track: TrackInfo;
  programName: string;
  onPlay: () => Promise<void> | void;
  onPause: () => void;
  onSync: () => Promise<void> | void;
  onToggleMute: () => void;
  onAdjustVolume: (delta: number) => void;
}

export function useAudioCasting({
  audioRef,
  isPlaying,
  track,
  programName,
  onPlay,
  onPause,
  onSync,
  onToggleMute,
  onAdjustVolume,
}: UseAudioCastingOptions) {
  const [castState, setCastState] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [activeProtocol, setActiveProtocol] = useState<CastProtocol>('none');
  const [connectedDeviceName, setConnectedDeviceName] = useState<string>('');
  const [castAvailable, setCastAvailable] = useState(false);
  const [airPlayAvailable, setAirPlayAvailable] = useState(false);
  const [googleCastSdkReady, setGoogleCastSdkReady] = useState(false);

  const [audioOutputs, setAudioOutputs] = useState<AudioOutputDevice[]>([]);
  const [selectedSinkId, setSelectedSinkId] = useState<string>('default');
  const [outputPickerSupported, setOutputPickerSupported] = useState(false);

  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string>('');
  const [castFeedback, setCastFeedback] = useState<string>('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speakResponse = useCallback((text: string) => {
    setVoiceFeedback(text);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'pt-BR';
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore synthesis errors
    }
  }, []);

  // Load Google Cast Web Sender SDK lazily on Chromium browsers
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as CastFrameworkWindow;

    const initCastFramework = () => {
      try {
        const castCtx = win.cast?.framework?.CastContext.getInstance();
        const receiverId = win.chrome?.cast?.media?.DEFAULT_MEDIA_RECEIVER_APP_ID || 'CC1AD845';
        const autoJoin = win.chrome?.cast?.AutoJoinPolicy?.ORIGIN_SCOPED || 'origin_scoped';
        if (!castCtx) return;

        castCtx.setOptions({
          receiverApplicationId: receiverId,
          autoJoinPolicy: autoJoin,
        });
        setGoogleCastSdkReady(true);
        setCastAvailable(true);
      } catch {
        setGoogleCastSdkReady(false);
      }
    };

    if (win.cast?.framework) {
      initCastFramework();
      return;
    }

    win.__onGCastApiAvailable = (isAvailable: boolean) => {
      if (isAvailable) {
        initCastFramework();
      }
    };

    if (!document.getElementById('google-cast-sender-sdk')) {
      const script = document.createElement('script');
      script.id = 'google-cast-sender-sdk';
      script.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
      script.async = true;
      script.onerror = () => setGoogleCastSdkReady(false);
      document.head.appendChild(script);
    }
  }, []);

  // Detect W3C Remote Playback, AirPlay, Audio Output Selection, and Voice Recognition
  useEffect(() => {
    const audio = audioRef.current as ExtendedAudioElement | null;
    const win = window as CastFrameworkWindow;

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    setVoiceSupported(Boolean(SpeechRec));

    const mediaDevices = navigator.mediaDevices as ExtendedMediaDevices | undefined;
    setOutputPickerSupported(
      Boolean(audio?.setSinkId && (mediaDevices?.selectAudioOutput || mediaDevices?.enumerateDevices))
    );

    if (!audio) return;

    // AirPlay (iOS / iPadOS / macOS Safari)
    if (typeof audio.webkitShowPlaybackTargetPicker === 'function') {
      setAirPlayAvailable(true);
    }

    const handleAirPlayAvailability = (event: Event & { availability?: string }) => {
      setAirPlayAvailable(event.availability === 'available');
    };
    const handleWirelessChanged = () => {
      if (audio.webkitCurrentPlaybackTargetIsWireless) {
        setCastState('connected');
        setActiveProtocol('airplay');
        setConnectedDeviceName('AirPlay / Sem Fio');
      } else if (activeProtocol === 'airplay') {
        setCastState('disconnected');
        setActiveProtocol('none');
        setConnectedDeviceName('');
      }
    };

    audio.addEventListener(
      'webkitplaybacktargetavailabilitychanged',
      handleAirPlayAvailability as EventListener
    );
    audio.addEventListener(
      'webkitcurrentplaybacktargetiswirelesschanged',
      handleWirelessChanged
    );

    // W3C Remote Playback API (Chrome Android/Tablet/Desktop)
    let watchId: number | undefined;
    const remote = audio.remote;
    const handleRemoteConnecting = () => {
      setCastState('connecting');
      setActiveProtocol('remote-playback');
      setConnectedDeviceName('Conectando dispositivo...');
    };
    const handleRemoteConnect = () => {
      setCastState('connected');
      setActiveProtocol('remote-playback');
      setConnectedDeviceName('Dispositivo Cast / TV');
    };
    const handleRemoteDisconnect = () => {
      setCastState('disconnected');
      setActiveProtocol('none');
      setConnectedDeviceName('');
    };

    if (remote) {
      remote.watchAvailability((available) => {
        if (available) setCastAvailable(true);
      }).then((id) => {
        watchId = id;
      }).catch(() => {
        // watchAvailability can reject when remote device selection is only triggered manually
      });

      remote.addEventListener('connecting', handleRemoteConnecting);
      remote.addEventListener('connect', handleRemoteConnect);
      remote.addEventListener('disconnect', handleRemoteDisconnect);
    }

    return () => {
      audio.removeEventListener(
        'webkitplaybacktargetavailabilitychanged',
        handleAirPlayAvailability as EventListener
      );
      audio.removeEventListener(
        'webkitcurrentplaybacktargetiswirelesschanged',
        handleWirelessChanged
      );
      if (remote) {
        if (watchId !== undefined) {
          void remote.cancelWatchAvailability(watchId).catch(() => {});
        }
        remote.removeEventListener('connecting', handleRemoteConnecting);
        remote.removeEventListener('connect', handleRemoteConnect);
        remote.removeEventListener('disconnect', handleRemoteDisconnect);
      }
    };
  }, [activeProtocol, audioRef]);

  const refreshAudioOutputs = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices
        .filter((d) => d.kind === 'audiooutput')
        .map((d, index) => {
          const rawLabel = d.label || (d.deviceId === 'default' ? 'Saída Padrão do Sistema' : `Saída de Áudio ${index + 1}`);
          const lower = rawLabel.toLowerCase();
          const isBluetoothLikely =
            lower.includes('bluetooth') ||
            lower.includes('airpods') ||
            lower.includes('jbl') ||
            lower.includes('headset') ||
            lower.includes('earbuds') ||
            lower.includes('bose') ||
            lower.includes('sony');
          return {
            deviceId: d.deviceId,
            label: rawLabel,
            isBluetoothLikely,
          };
        });
      setAudioOutputs(outputs);
    } catch {
      setAudioOutputs([]);
    }
  }, []);

  useEffect(() => {
    void refreshAudioOutputs();
    if (!navigator.mediaDevices?.addEventListener) return;
    const handler = () => void refreshAudioOutputs();
    navigator.mediaDevices.addEventListener('devicechange', handler);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handler);
    };
  }, [refreshAudioOutputs]);

  // Trigger Google Cast / Remote Playback / AirPlay
  const startCast = useCallback(async () => {
    setCastFeedback('');
    const audio = audioRef.current as ExtendedAudioElement | null;
    const win = window as CastFrameworkWindow;

    // 1. Try Google Cast SDK first if ready
    if (googleCastSdkReady && win.cast?.framework && win.chrome?.cast?.media) {
      try {
        setCastState('connecting');
        const castContext = win.cast.framework.CastContext.getInstance();
        await castContext.requestSession();
        const session = castContext.getCurrentSession();
        if (session) {
          const mediaInfo = new win.chrome.cast.media.MediaInfo(STREAM_URL, 'audio/mpeg');
          mediaInfo.streamType = win.chrome.cast.media.StreamType?.LIVE || 'LIVE';
          const metadata = new win.chrome.cast.media.MusicTrackMediaMetadata();
          metadata.title = track.title;
          metadata.artist = track.artist;
          metadata.albumName = `${programName} · Intercontinental Web Radio`;
          metadata.images = [{ url: `${window.location.origin}/pwa-512x512.png` }];
          mediaInfo.metadata = metadata;

          const loadReq = new win.chrome.cast.media.LoadRequest(mediaInfo);
          await session.loadMedia(loadReq);

          const devName = session.getCastDevice().friendlyName || 'Google Cast';
          setCastState('connected');
          setActiveProtocol('google-cast');
          setConnectedDeviceName(devName);
          setCastFeedback(`Transmitindo ao vivo para ${devName}.`);
          return;
        }
      } catch {
        setCastState('disconnected');
      }
    }

    // 2. Try Apple AirPlay (iPhone, iPad, Mac Safari)
    if (audio && typeof audio.webkitShowPlaybackTargetPicker === 'function') {
      try {
        audio.webkitShowPlaybackTargetPicker();
        setCastFeedback('Selecione sua caixa AirPlay ou fone Bluetooth no seletor do sistema.');
        return;
      } catch {
        // continue to remote playback fallback
      }
    }

    // 3. Try W3C Remote Playback API (Chrome / Edge on Android, Tablets & Desktop)
    if (audio?.remote) {
      try {
        await audio.remote.prompt();
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message.toLowerCase().includes('cancel')) {
          setCastFeedback('Seleção de dispositivo cancelada.');
        } else {
          setCastFeedback(
            'Nenhum dispositivo Cast detectado automaticamente. No Chrome, você também pode usar o menu ⋮ > Transmitir.'
          );
        }
        return;
      }
    }

    setCastFeedback(
      'Use o seletor de saída Bluetooth/Cast do navegador ou pareie diretamente nas configurações do aparelho.'
    );
  }, [audioRef, googleCastSdkReady, programName, track.artist, track.title]);

  const stopCast = useCallback(() => {
    const win = window as CastFrameworkWindow;
    if (activeProtocol === 'google-cast' && win.cast?.framework) {
      try {
        win.cast.framework.CastContext.getInstance().endCurrentSession(true);
      } catch {
        // ignore
      }
    }
    setCastState('disconnected');
    setActiveProtocol('none');
    setConnectedDeviceName('');
    setCastFeedback('Transmissão externa encerrada.');
  }, [activeProtocol]);

  // Select Bluetooth or wired audio output device via Web Audio Output API
  const selectAudioOutputDevice = useCallback(
    async (deviceId?: string) => {
      setCastFeedback('');
      const audio = audioRef.current as ExtendedAudioElement | null;
      const mediaDevices = navigator.mediaDevices as ExtendedMediaDevices | undefined;
      if (!audio?.setSinkId) {
        setCastFeedback(
          'Neste aparelho, altere a saída Bluetooth diretamente pela Central de Controle do celular ou tablet.'
        );
        return;
      }

      try {
        let targetId = deviceId;
        let targetLabel = '';

        if (!targetId && mediaDevices?.selectAudioOutput) {
          const picked = await mediaDevices.selectAudioOutput();
          targetId = picked.deviceId;
          targetLabel = picked.label;
        }

        if (!targetId) return;

        await audio.setSinkId(targetId);
        setSelectedSinkId(targetId);
        await refreshAudioOutputs();

        const matched = audioOutputs.find((o) => o.deviceId === targetId);
        const label = targetLabel || matched?.label || 'Saída selecionada';

        if (targetId !== 'default') {
          setActiveProtocol('bluetooth-sink');
          setConnectedDeviceName(label);
          setCastState('connected');
        } else {
          setActiveProtocol('none');
          setConnectedDeviceName('');
          setCastState('disconnected');
        }
        setCastFeedback(`Áudio direcionado para: ${label}.`);
      } catch {
        setCastFeedback('Não foi possível alterar a saída de áudio neste navegador.');
      }
    },
    [audioOutputs, audioRef, refreshAudioOutputs]
  );

  // Voice Command Listener (Portuguese pt-BR)
  const toggleVoiceCommand = useCallback(() => {
    const win = window as CastFrameworkWindow;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceFeedback('Reconhecimento de voz não disponível neste navegador.');
      return;
    }

    if (isListeningVoice && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningVoice(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'pt-BR';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      setIsListeningVoice(true);
      setVoiceFeedback('Ouvindo comando... Diga "tocar", "pausar" ou "qual música".');

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.toLowerCase().trim() || '';
        setIsListeningVoice(false);

        if (!transcript) {
          setVoiceFeedback('Não entendi o comando. Tente novamente.');
          return;
        }

        if (transcript.includes('tocar') || transcript.includes('play') || transcript.includes('ligar')) {
          void onPlay();
          speakResponse(`Tocando Intercontinental Web Radio. Programa ${programName}.`);
        } else if (transcript.includes('pausar') || transcript.includes('parar') || transcript.includes('desligar')) {
          onPause();
          speakResponse('Rádio pausada.');
        } else if (transcript.includes('silenciar') || transcript.includes('mudo')) {
          onToggleMute();
          speakResponse('Alternando modo silencioso.');
        } else if (transcript.includes('aumentar')) {
          onAdjustVolume(15);
          speakResponse('Aumentando o volume.');
        } else if (transcript.includes('diminuir') || transcript.includes('abaixar')) {
          onAdjustVolume(-15);
          speakResponse('Diminuindo o volume.');
        } else if (transcript.includes('sincronizar') || transcript.includes('atualizar')) {
          void onSync();
          speakResponse('Sincronizando transmissão ao vivo.');
        } else if (
          transcript.includes('música') ||
          transcript.includes('programa') ||
          transcript.includes('tocando')
        ) {
          const status = isPlaying ? 'Agora no ar' : 'Na programação atual';
          speakResponse(`${status}: ${track.title}, de ${track.artist}, no programa ${programName}.`);
        } else if (transcript.includes('transmitir') || transcript.includes('cast') || transcript.includes('conectar')) {
          void startCast();
          speakResponse('Abrindo seleção de dispositivos para transmissão.');
        } else {
          setVoiceFeedback(`Comando "${transcript}" não reconhecido. Tente "tocar", "pausar" ou "qual música".`);
        }
      };

      recognition.onerror = () => {
        setIsListeningVoice(false);
        setVoiceFeedback('Permita o microfone no navegador para usar comandos de voz.');
      };

      recognition.onend = () => {
        setIsListeningVoice(false);
      };

      recognition.start();
    } catch {
      setIsListeningVoice(false);
      setVoiceFeedback('Não foi possível iniciar o comando de voz.');
    }
  }, [
    isListeningVoice,
    isPlaying,
    onAdjustVolume,
    onPause,
    onPlay,
    onSync,
    onToggleMute,
    programName,
    speakResponse,
    startCast,
    track.artist,
    track.title,
  ]);

  return {
    castState,
    activeProtocol,
    connectedDeviceName,
    castAvailable,
    airPlayAvailable,
    googleCastSdkReady,
    audioOutputs,
    selectedSinkId,
    outputPickerSupported,
    voiceSupported,
    isListeningVoice,
    voiceFeedback,
    castFeedback,
    startCast,
    stopCast,
    selectAudioOutputDevice,
    refreshAudioOutputs,
    toggleVoiceCommand,
  };
}
