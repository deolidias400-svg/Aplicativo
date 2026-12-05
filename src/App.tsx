import React, { useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  Cast,
  Check,
  Clock,
  Disc3,
  Download,
  ExternalLink,
  Heart,
  History,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  QrCode,
  Radio,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Share2,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { ConnectDeviceModal, ConnectModalTab } from './components/ConnectDeviceModal';
import { FloatingNotes } from './components/FloatingNotes';
import { LcdDisplay } from './components/LcdDisplay';
import { MusicSearchModal } from './components/MusicSearchModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ChatMessage, RadioAssistantChat } from './components/RadioAssistantChat';
import { useAudioCasting } from './hooks/useAudioCasting';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { STREAM_URL, useRadioPlayer } from './hooks/useRadioPlayer';

const SLEEP_OPTIONS = [
  { label: 'Desligado', value: null },
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '60m', value: 60 },
] as const;

interface EqBandConfig {
  id: 'subBass' | 'lowMid' | 'highMid' | 'treble';
  label: string;
  freqLabel: string;
  frequency: number;
  type: BiquadFilterType;
}

const EQ_BANDS: readonly EqBandConfig[] = [
  { id: 'subBass', label: 'Graves', freqLabel: '60 Hz', frequency: 60, type: 'lowshelf' },
  { id: 'lowMid', label: 'Méd-Baix', freqLabel: '250 Hz', frequency: 250, type: 'peaking' },
  { id: 'highMid', label: 'Méd-Alt', freqLabel: '1 kHz', frequency: 1000, type: 'peaking' },
  { id: 'treble', label: 'Agudos', freqLabel: '8 kHz', frequency: 8000, type: 'highshelf' },
] as const;

type EqValues = Record<EqBandConfig['id'], number>;

const DEFAULT_EQ: EqValues = {
  subBass: 0,
  lowMid: 0,
  highMid: 0,
  treble: 0,
};

const EQ_PRESETS: ReadonlyArray<{
  name: string;
  values: EqValues;
}> = [
  { name: 'Flat', values: { subBass: 0, lowMid: 0, highMid: 0, treble: 0 } },
  { name: 'Bass Boost', values: { subBass: 7, lowMid: 3, highMid: -1, treble: 2 } },
  { name: 'Vocal', values: { subBass: -2, lowMid: 2, highMid: 6, treble: 4 } },
  { name: 'Liquid Gold', values: { subBass: 5, lowMid: 2, highMid: 4, treble: 6 } },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const {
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
    currentProgram,
    nextProgram,
    history,
    sleepMinutesRemaining,
    wakeLockActive,
    wakeLockSupported,
    play,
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
  } = useRadioPlayer(isOnline);

  const {
    castState,
    activeProtocol,
    connectedDeviceName,
    airPlayAvailable,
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
  } = useAudioCasting({
    audioRef,
    isPlaying,
    track,
    programName: currentProgram.name,
    onPlay: play,
    onPause: pause,
    onSync: syncLive,
    onToggleMute: toggleMute,
    onAdjustVolume: adjustVolume,
  });

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [rightTab, setRightTab] = useState<'now' | 'history' | 'chat'>('now');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [localChatInput, setLocalChatInput] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [quickGoogleOpen, setQuickGoogleOpen] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectModalTab, setConnectModalTab] = useState<ConnectModalTab>('cast');
  const [syncSpinning, setSyncSpinning] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [artistImgError, setArtistImgError] = useState(false);
  const [eqValues, setEqValues] = useState<EqValues>(DEFAULT_EQ);

  const eqFiltersRef = useRef<Record<EqBandConfig['id'], BiquadFilterNode> | null>(null);
  const wiredAnalyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    setArtistImgError(false);
  }, [artistImageUrl]);

  useEffect(() => {
    const analyser = analyserRef.current;
    if (!analyser || wiredAnalyserRef.current === analyser) return;

    try {
      const ctx = analyser.context;
      if (!(ctx instanceof AudioContext)) return;

      const subBass = ctx.createBiquadFilter();
      subBass.type = 'lowshelf';
      subBass.frequency.value = 60;

      const lowMid = ctx.createBiquadFilter();
      lowMid.type = 'peaking';
      lowMid.frequency.value = 250;
      lowMid.Q.value = 1.2;

      const highMid = ctx.createBiquadFilter();
      highMid.type = 'peaking';
      highMid.frequency.value = 1000;
      highMid.Q.value = 1.2;

      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 8000;

      subBass.gain.value = eqValues.subBass;
      lowMid.gain.value = eqValues.lowMid;
      highMid.gain.value = eqValues.highMid;
      treble.gain.value = eqValues.treble;

      subBass.connect(lowMid);
      lowMid.connect(highMid);
      highMid.connect(treble);
      treble.connect(analyser);

      eqFiltersRef.current = { subBass, lowMid, highMid, treble };
      wiredAnalyserRef.current = analyser;
    } catch {
      // Keep UI sliders active even if audio graph routing is restricted by stream CORS
    }
  }, [analyserRef, isPlaying, eqValues.subBass, eqValues.lowMid, eqValues.highMid, eqValues.treble]);

  useEffect(() => {
    const filters = eqFiltersRef.current;
    if (!filters) return;
    filters.subBass.gain.value = eqValues.subBass;
    filters.lowMid.gain.value = eqValues.lowMid;
    filters.highMid.gain.value = eqValues.highMid;
    filters.treble.gain.value = eqValues.treble;
  }, [eqValues]);

  const handleEqChange = (bandId: EqBandConfig['id'], nextGain: number) => {
    setEqValues((prev) => ({ ...prev, [bandId]: nextGain }));
  };

  const handleResetEq = () => {
    setEqValues(DEFAULT_EQ);
  };

  const googleSearchQuery = encodeURIComponent(`${track.title} ${track.artist} ${track.album}`);
  const googleSearchUrl = `https://www.google.com/search?q=${googleSearchQuery}`;

  const handleOpenMusicSearch = () => {
    setSearchModalOpen(true);
    setQuickGoogleOpen(true);
  };

  const buildAssistantReply = (promptText: string): string => {
    const q = promptText.toLowerCase();
    if (q.includes('música') || q.includes('musica') || q.includes('tocando') || q.includes('artista') || q.includes('álbum') || q.includes('album')) {
      return `Agora está tocando "${track.title}" de ${track.artist} (Disco: ${track.album}) no programa ${currentProgram.name}.`;
    }
    if (q.includes('próximo') || q.includes('proximo') || q.includes('programação') || q.includes('programacao')) {
      return `O programa atual é ${currentProgram.name} (${currentProgram.timeRange} · ${currentProgram.genre}) e o próximo é ${nextProgram.name}.`;
    }
    if (q.includes('equalizador') || q.includes('grave') || q.includes('agudo') || q.includes('som')) {
      return `O equalizador de 4 bandas está ativo (${eqValues.subBass}dB Graves, ${eqValues.lowMid}dB Méd-Baix, ${eqValues.highMid}dB Méd-Alt, ${eqValues.treble}dB Agudos). Você também pode usar os presets Flat, Bass Boost, Vocal ou Liquid Gold.`;
    }
    return `Intercontinental Web Radio: no ar "${track.title}" — ${track.artist}, programa ${currentProgram.name}. Pergunte sobre a música atual, o próximo programa ou o equalizador.`;
  };

  const handleSendLocalAssistantMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localChatInput.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: clean,
    } as ChatMessage;

    const botMsg: ChatMessage = {
      id: `assistant-${Date.now() + 1}`,
      role: 'assistant',
      text: buildAssistantReply(clean),
    } as ChatMessage;

    setChatMessages((prev) => [...prev, userMsg, botMsg]);
    setLocalChatInput('');
  };

  const openConnectModal = (tab: ConnectModalTab) => {
    setConnectModalTab(tab);
    setConnectModalOpen(true);
  };

  const handleDownloadApp = async () => {
    if (isInstallable) {
      const installed = await install();
      if (installed) return;
    }
    openConnectModal('qr');
  };

  const handleShareGeneral = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Intercontinental Web Radio',
          text: `Ouça ${track.title} — ${track.artist} (${currentProgram.name}) na Intercontinental Web Radio ao vivo!`,
          url,
        });
        return;
      } catch {
        // fallback to copy
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback(true);
      window.setTimeout(() => setShareFeedback(false), 2000);
    } catch {
      openConnectModal('qr');
    }
  };

  const handleSyncClick = () => {
    setSyncSpinning(true);
    window.setTimeout(() => setSyncSpinning(false), 650);
    void syncLive();
  };

  const audioStateLabel = !isOnline
    ? 'SEM REDE'
    : isReconnecting
      ? 'RECONECTANDO'
      : isBuffering && !isPlaying
        ? 'CONECTANDO'
        : isPlaying
          ? 'NO AR'
          : 'PAUSADO';

  const isDiscSpinning = isPlaying && isOnline && !isMuted;

  return (
    <div className="radio-premium relative min-h-dvh w-full flex flex-col justify-between overflow-x-hidden">
      <style>{`
        @keyframes vinylSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .vinyl-spin {
          animation: vinylSpin 5.5s linear infinite;
        }

        /* INTERCONTINENTAL INFINITY — visual identity layer */
        .radio-premium {
          isolation: isolate;
          color: #f8f4e9;
          background:
            radial-gradient(ellipse at 12% 8%, rgba(31, 111, 150, .19), transparent 34%),
            radial-gradient(ellipse at 88% 82%, rgba(195, 145, 35, .16), transparent 38%),
            linear-gradient(135deg, #050914 0%, #0a1020 48%, #090b12 100%);
        }
        .radio-premium::before {
          content: "";
          position: fixed;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          opacity: .16;
          background-image:
            linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
          background-size: 42px 42px;
          mask-image: linear-gradient(to bottom, black, transparent 88%);
        }
        .radio-premium header a {
          letter-spacing: -.035em;
          text-shadow: 0 0 24px rgba(245,197,66,.2);
        }
        .radio-premium main > div {
          position: relative;
          overflow: hidden;
          border-color: rgba(245,197,66,.58);
          background:
            radial-gradient(ellipse at 0% 0%, rgba(36,128,170,.13), transparent 42%),
            linear-gradient(145deg, rgba(17,25,42,.97), rgba(8,12,22,.98) 58%, rgba(25,20,12,.97));
          box-shadow: 0 30px 90px rgba(0,0,0,.58), 0 0 55px rgba(44,140,190,.09), 0 0 35px rgba(212,175,55,.12);
          backdrop-filter: blur(22px);
        }
        .radio-premium main > div::before {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          border-radius: inherit;
          background: linear-gradient(115deg, rgba(255,255,255,.055), transparent 24%, transparent 72%, rgba(245,197,66,.045));
        }
        .radio-premium section {
          transition: border-color .25s ease, box-shadow .25s ease, transform .25s ease;
        }
        .radio-premium section:hover {
          border-color: rgba(245,197,66,.58);
          box-shadow: 0 12px 32px rgba(0,0,0,.22), 0 0 22px rgba(65,157,198,.07);
        }
        .radio-premium button {
          transition: transform .18s ease, filter .18s ease, background-color .18s ease, border-color .18s ease;
        }
        .radio-premium button:hover {
          filter: brightness(1.12);
        }
        .radio-premium button:focus-visible,
        .radio-premium input:focus-visible {
          outline: 2px solid #f5c542;
          outline-offset: 3px;
        }
        .radio-premium .bg-gold-liquid {
          background: linear-gradient(135deg, #fff0a8 0%, #e9bd48 38%, #b9821e 72%, #f6d879 100%);
          box-shadow: inset 0 1px 0 rgba(255,255,255,.55), 0 5px 18px rgba(202,153,39,.22);
        }
        .radio-premium .text-gold-gradient {
          background: linear-gradient(110deg, #fff2b4 0%, #eac45b 42%, #fff8d9 68%, #c48a25 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .radio-premium .volume-slider {
          accent-color: #e8bd4c;
          cursor: pointer;
        }
        .radio-premium audio {
          display: none;
        }
        @media (prefers-reduced-motion: reduce) {
          .radio-premium *, .radio-premium *::before, .radio-premium *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <FloatingNotes />

      {/* Warm liquid gold ambient glows */}
      <div
        className="fixed -top-32 -left-24 w-[480px] h-[480px] rounded-full pointer-events-none z-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 197, 66, 0.22) 0%, rgba(184, 134, 11, 0.08) 45%, transparent 70%)',
        }}
        aria-hidden="true"
      />
      <div
        className="fixed -bottom-36 -right-24 w-[440px] h-[440px] rounded-full pointer-events-none z-0 opacity-70"
        style={{
          background: 'radial-gradient(circle, rgba(255, 215, 0, 0.16) 0%, transparent 65%)',
        }}
        aria-hidden="true"
      />

      {/* Top Navigation Bar (Compact 3-zone contract) */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-5 pb-2 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="./"
          className="text-base sm:text-xl font-extrabold tracking-tight text-gold-gradient whitespace-nowrap shrink-0"
        >
          Intercontinental Web Radio
        </a>

        {/* Zone 2: Clean view navigation links (tablet/desktop) */}
        <nav
          className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#d2c29e]"
          aria-label="Navegação principal"
        >
          <button
            type="button"
            onClick={() => setRightTab('now')}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
              rightTab === 'now'
                ? 'text-[#fff3b0] border-b-2 border-[#f5c542]'
                : 'hover:text-[#fffaf0]'
            }`}
          >
            Ao Vivo
          </button>
          <button
            type="button"
            onClick={() => setRightTab('history')}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
              rightTab === 'history'
                ? 'text-[#fff3b0] border-b-2 border-[#f5c542]'
                : 'hover:text-[#fffaf0]'
            }`}
          >
            Últimas Tocadas
          </button>
          <button
            type="button"
            onClick={() => setRightTab('chat')}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
              rightTab === 'chat'
                ? 'text-[#fff3b0] border-b-2 border-[#f5c542]'
                : 'hover:text-[#fffaf0]'
            }`}
          >
            Chat IA
          </button>
          <button
            type="button"
            onClick={() => openConnectModal('qr')}
            className="whitespace-nowrap shrink-0 pb-0.5 hover:text-[#fffaf0] transition-colors cursor-pointer"
          >
            QR e Tablet
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton onOpenConnectModal={() => openConnectModal('qr')} />
          <button
            type="button"
            onClick={() => openConnectModal('cast')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 active:scale-[0.97] transition cursor-pointer ${
              castState === 'connected'
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                : 'bg-white/[0.07] hover:bg-white/[0.12] border-[#f5c542]/40 text-[#fff3b0]'
            }`}
          >
            <Cast className="w-4 h-4 text-[#f5c542] shrink-0" />
            <span className="hidden sm:inline">
              {castState === 'connected' ? 'Transmitindo' : 'Cast & Conectar'}
            </span>
            <span className="sm:hidden">Conectar</span>
          </button>
        </div>
      </header>

      {/* Main Responsive Radio Console */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-2 sm:py-4 flex items-center">
        <div className="w-full rounded-[28px] sm:rounded-[34px] border-2 sm:border-[3px] border-[#d4af37]/80 bg-gradient-to-br from-[#1f190d]/95 via-[#0d0b07]/95 to-[#1b150a]/95 shadow-[0_24px_65px_rgba(0,0,0,0.85),0_0_38px_rgba(212,175,55,0.2)] backdrop-blur-xl p-4 sm:p-6 lg:p-8">
          {/* Station Masthead */}
          <div className="text-center pb-4 mb-4 sm:pb-5 sm:mb-5 border-b border-[#f5c542]/20">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-gold-gradient [text-wrap:balance] drop-shadow-[0_4px_16px_rgba(245,197,66,0.3)]">
              Intercontinental Web Radio
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-bold uppercase tracking-[0.26em] text-[#fff3b0]/90">
              Aplicativo Oficial
            </p>
          </div>

          {/* Autoplay Blocked Assistant Resume Prompt */}
          {autoplayBlocked && !isPlaying && (
            <div className="mb-4 rounded-xl px-4 py-3 bg-[#f5c542]/18 border border-[#f5c542]/55 text-[#fff9e6] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
              <span>Atalho pronto: toque para liberar o áudio ao vivo neste navegador.</span>
              <button
                type="button"
                onClick={() => void play()}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-gold-liquid text-[#161104] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Iniciar Áudio
              </button>
            </div>
          )}

          {/* Offline / Reconnection Banner */}
          {(!isOnline || isReconnecting) && (
            <div
              role="status"
              className="mb-4 rounded-xl px-4 py-2.5 bg-amber-500/15 border border-amber-400/45 text-amber-100 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {!isOnline
                    ? 'Sem conexão com a internet. O áudio voltará automaticamente quando a rede retornar.'
                    : 'Reconectando à transmissão ao vivo...'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSyncClick}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tentar agora
              </button>
            </div>
          )}

          {/* Voice Feedback Banner when listening or announcing */}
          {(isListeningVoice || voiceFeedback) && (
            <div
              role="status"
              className="mb-4 rounded-xl px-4 py-2.5 bg-white/[0.06] border border-[#f5c542]/40 text-[#fff3b0] text-xs sm:text-sm font-medium flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Mic
                  className={`w-4 h-4 shrink-0 ${isListeningVoice ? 'text-red-400' : 'text-[#f5c542]'}`}
                />
                <span className="truncate">{voiceFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => openConnectModal('voice')}
                className="text-xs font-bold text-[#f5c542] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver comandos
              </button>
            </div>
          )}

          {/* Responsive 2-column Console on Tablet/Desktop, Single-column Ergonomic on Smartphone */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-stretch">
            {/* Left Stage: Spinning Turntable Disc above LCD Spectrum Analyzer + 4-Band Equalizer */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              {/* Spinning Vinyl Turntable Window above Spectrum Display */}
              <section
                aria-label="Visor de disco girando"
                className="relative rounded-2xl border border-[#f5c542]/45 bg-gradient-to-br from-[#1b1509] via-[#0d0a04] to-[#171208] px-4 py-3.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)] flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-[#f5c542]/75 bg-[radial-gradient(circle_at_center,#29200c_0%,#110e07_34%,#1c160a_36%,#0b0905_55%,#1b1509_57%,#090704_78%,#241c0b_80%,#090704_100%)] shadow-[0_0_24px_rgba(245,197,66,0.28)] flex items-center justify-center shrink-0 ${
                      isDiscSpinning ? 'vinyl-spin' : ''
                    }`}
                  >
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gold-liquid border border-[#fff3b0] flex items-center justify-center text-[#161104] shadow-inner">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#161104]" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#f5c542]">
                        {isDiscSpinning ? 'Disco Girando' : 'Disco em Espera'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                          isPlaying && isOnline
                            ? 'bg-red-600/80 border-red-300/60 text-white'
                            : 'bg-black/60 border-[#f5c542]/25 text-[#d2c29e]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isPlaying && isOnline ? 'bg-white animate-pulse' : 'bg-[#d2c29e]'
                          }`}
                        />
                        <span>{isPlaying && isOnline ? 'On Air' : 'Standby'}</span>
                      </span>
                    </div>

                    <p className="text-sm sm:text-base font-extrabold text-[#fff9e6] truncate mt-0.5">
                      {track.title}
                    </p>
                    <p className="text-xs text-[#d2c29e] truncate">
                      {track.artist} · {currentProgram.name}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2 text-[#f5c542]/80 shrink-0">
                  <Disc3 className={`w-6 h-6 ${isDiscSpinning ? 'animate-spin' : ''}`} />
                </div>
              </section>

              {/* Multi-Color LCD & Spectrum Analyzer */}
              <LcdDisplay
                lcdTheme={lcdTheme}
                onChangeTheme={setLcdTheme}
                isPlaying={isPlaying}
                isMuted={isMuted}
                isReconnecting={isReconnecting}
                isOnline={isOnline}
                analyserRef={analyserRef}
                freqDataRef={freqDataRef}
                useRealAudioRef={useRealAudioRef}
              />

              {/* 4-Band Equalizer Console */}
              <section
                aria-label="Equalizador de 4 bandas"
                className="rounded-2xl bg-gradient-to-br from-[#1f190c]/95 to-[#0f0c06]/95 border border-[#f5c542]/35 p-3.5 sm:p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#f5c542] shrink-0" />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#fff3b0]">
                      Equalizador 4 Bandas
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {EQ_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => setEqValues(preset.values)}
                        className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-[#f5c542]/20 border border-[#f5c542]/25 text-[10px] font-bold text-[#fff3b0] transition cursor-pointer"
                      >
                        {preset.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleResetEq}
                      title="Zerar equalização"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-[#f5c542]/25 text-[10px] font-bold text-[#d2c29e] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 text-[#f5c542]" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {EQ_BANDS.map((band) => {
                    const dbValue = eqValues[band.id];
                    return (
                      <div
                        key={band.id}
                        className="rounded-xl bg-black/45 border border-[#f5c542]/20 p-2.5 flex flex-col justify-between gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-extrabold text-[#fff9e6] truncate">
                            {band.label}
                          </span>
                          <span className="text-[10px] font-bold text-[#f5c542] tabular-nums">
                            {dbValue > 0 ? `+${dbValue}dB` : `${dbValue}dB`}
                          </span>
                        </div>

                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={dbValue}
                          onChange={(e) => handleEqChange(band.id, Number(e.target.value))}
                          aria-label={`${band.label} (${band.freqLabel})`}
                          className="volume-slider w-full"
                        />

                        <span className="text-[10px] font-semibold text-[#d2c29e] text-center">
                          {band.freqLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Subtle unboxed status & active output line under LCD */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#d2c29e]">
                <div className="flex items-center gap-2 min-w-0">
                  {isPlaying && isOnline && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#ff3b30] shadow-[0_0_8px_#ff3b30] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-bold text-[#fff3b0] whitespace-nowrap">
                    {castState === 'connected'
                      ? `Transmitindo: ${connectedDeviceName}`
                      : isPlaying && isOnline
                        ? 'No Ar'
                        : 'Pronta para tocar'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {backgroundReady
                      ? 'Reprodução em segundo plano e tela bloqueada ativa'
                      : 'Bluetooth, Cast e Assistentes'}
                  </span>
                </div>

                {castState === 'connected' ? (
                  <button
                    type="button"
                    onClick={stopCast}
                    className="font-bold text-red-300 hover:text-red-200 whitespace-nowrap cursor-pointer"
                  >
                    Encerrar Cast
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openConnectModal('qr')}
                    className="font-semibold text-[#f5c542] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Abrir no Tablet / Celular</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Stage: Now Playing / Program Info + Ergonomic Controls + Connectivity Actions */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              {/* Segmented switch between Now Playing, Recent Tracks, and AI Chat + Share */}
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-[#f5c542]/20">
                  <button
                    type="button"
                    onClick={() => setRightTab('now')}
                    className={`flex-1 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      rightTab === 'now'
                        ? 'bg-gold-liquid text-[#161104] shadow-sm'
                        : 'text-[#d2c29e] hover:text-[#fffaf0]'
                    }`}
                  >
                    <Music className="w-3.5 h-3.5 shrink-0" />
                    <span>No Ar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab('history')}
                    className={`flex-1 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      rightTab === 'history'
                        ? 'bg-gold-liquid text-[#161104] shadow-sm'
                        : 'text-[#d2c29e] hover:text-[#fffaf0]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>Recentes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab('chat')}
                    className={`flex-1 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      rightTab === 'chat'
                        ? 'bg-gold-liquid text-[#161104] shadow-sm'
                        : 'text-[#d2c29e] hover:text-[#fffaf0]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Chat IA</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleShareGeneral()}
                  aria-label="Compartilhar link da rádio"
                  title="Compartilhar"
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-black/45 border border-[#f5c542]/25 hover:bg-white/10 flex items-center justify-center text-[#f5c542] active:scale-95 transition cursor-pointer shrink-0"
                >
                  {shareFeedback ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Track + Program Metadata OR Recent History OR AI Chat */}
              {rightTab === 'now' ? (
                <section
                  aria-label="Informações da música e programa atual"
                  className="rounded-2xl bg-gradient-to-br from-[#241d0e]/90 to-[#100d07]/95 border border-[#f5c542]/35 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold tracking-wider text-[#f5c542]">
                    <span className="flex items-center gap-1.5 truncate">
                      <Radio className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{currentProgram.name}</span>
                    </span>
                    <span className="tabular-nums shrink-0">{audioStateLabel}</span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    {/* Artist Portrait when available, otherwise Golden Disc + Album Name */}
                    <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl border border-[#f5c542]/45 bg-[#120e05] overflow-hidden shrink-0 flex items-center justify-center shadow-inner">
                      {artistImageUrl && !artistImgError ? (
                        <img
                          src={artistImageUrl}
                          alt={`Foto de ${track.artist}`}
                          referrerPolicy="no-referrer"
                          onError={() => setArtistImgError(true)}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full p-2 bg-gradient-to-br from-[#2a200b] via-[#151006] to-[#0a0803] flex flex-col items-center justify-center text-center gap-1">
                          <Disc3 className="w-6 h-6 text-[#f5c542] shrink-0" />
                          <span className="text-[10px] font-bold text-[#fff3b0] leading-tight line-clamp-2">
                            {track.album}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-base sm:text-lg font-extrabold text-[#fff9e6] leading-snug line-clamp-2">
                        {track.title}
                      </h2>
                      <p className="text-xs sm:text-sm font-bold text-[#f5c542] mt-0.5 truncate">
                        {track.artist}
                      </p>
                      <p className="text-[11px] font-medium text-[#d2c29e] mt-1 truncate">
                        Disco: {track.album}
                      </p>
                    </div>
                  </div>

                  {/* Clean unboxed metadata separated by hairline divider (Zero-Pill Discipline) */}
                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#f5c542]/18">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#d2c29e]/80">
                        Programa ({currentProgram.timeRange})
                      </span>
                      <span className="block text-xs sm:text-sm font-bold text-[#fff3b0] truncate mt-0.5">
                        {currentProgram.genre}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#d2c29e]/80">
                        Próximo Programa
                      </span>
                      <span className="block text-xs sm:text-sm font-bold text-[#fff3b0] truncate mt-0.5">
                        {nextProgram.name}
                      </span>
                    </div>
                  </div>

                  {/* Google Search Grounding + Direct Google Search Link */}
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleOpenMusicSearch}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-[#f5c542]/30 text-xs font-bold text-[#fff3b0] flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
                      <span>Pesquisar sobre esta música no Google</span>
                    </button>

                    {quickGoogleOpen && (
                      <a
                        href={googleSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#f5c542]/15 hover:bg-[#f5c542]/25 border border-[#f5c542]/45 text-[11px] font-bold text-[#fff9e6] flex items-center justify-center gap-1.5 transition"
                      >
                        <span>Abrir resultados diretos no Google</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
                      </a>
                    )}
                  </div>
                </section>
              ) : rightTab === 'history' ? (
                <section
                  aria-label="Histórico de músicas tocadas"
                  className="rounded-2xl bg-gradient-to-br from-[#241d0e]/90 to-[#100d07]/95 border border-[#f5c542]/35 p-4 flex flex-col gap-2 min-h-[154px] max-h-[220px] overflow-y-auto"
                >
                  {history.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-4 text-xs text-[#d2c29e]">
                      <p className="font-semibold text-[#fff3b0]">Nenhuma faixa registrada ainda</p>
                      <p className="mt-1 opacity-80">
                        As músicas exibidas durante sua audição aparecerão aqui automaticamente.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#f5c542]/15">
                      {history.map((item) => (
                        <li
                          key={item.id}
                          className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#fff9e6] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#d2c29e] truncate">
                              {item.artist} · {item.program}
                            </p>
                          </div>
                          <span className="text-[11px] font-lcd text-[#f5c542] tabular-nums shrink-0">
                            {item.playedAt}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : (
                <div className="rounded-2xl bg-gradient-to-br from-[#241d0e]/90 to-[#100d07]/95 border border-[#f5c542]/35 p-3.5 flex flex-col gap-2.5 max-h-[260px]">
                  <RadioAssistantChat
                    messages={chatMessages}
                    onMessagesChange={setChatMessages}
                    track={track}
                    programName={currentProgram.name}
                  />

                  <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1 text-xs">
                    {chatMessages.map((msg, idx) => {
                      const text =
                        typeof (msg as { text?: unknown }).text === 'string'
                          ? (msg as { text: string }).text
                          : typeof (msg as { content?: unknown }).content === 'string'
                            ? (msg as { content: string }).content
                            : '';
                      if (!text) return null;
                      const isUser = (msg as { role?: string }).role === 'user';
                      return (
                        <div
                          key={(msg as { id?: string }).id ?? idx}
                          className={`rounded-xl px-2.5 py-1.5 ${
                            isUser
                              ? 'bg-[#f5c542]/20 text-[#fff9e6] ml-4'
                              : 'bg-black/45 border border-[#f5c542]/20 text-[#d2c29e] mr-4'
                          }`}
                        >
                          {text}
                        </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSendLocalAssistantMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={localChatInput}
                      onChange={(e) => setLocalChatInput(e.target.value)}
                      placeholder="Pergunte sobre a música ou programa..."
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-black/50 border border-[#f5c542]/30 text-xs text-[#fff9e6] placeholder:text-[#d2c29e]/60 focus:outline-none focus:border-[#f5c542]"
                    />
                    <button
                      type="submit"
                      aria-label="Enviar mensagem para o Chat IA"
                      className="min-h-[38px] px-3 rounded-xl bg-gold-liquid text-[#161104] text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar</span>
                    </button>
                  </form>
                </div>
              )}

              {/* Ergonomic Player Controls (Thumb-Zone Friendly >= 48px hitboxes) */}
              <section
                aria-label="Controles de reprodução"
                className="rounded-3xl bg-[#1a150b]/90 border border-[#f5c542]/35 p-4 flex flex-col gap-4 shadow-inner"
              >
                {/* Volume Slider */}
                <div className="flex items-center gap-3 min-h-[44px]">
                  <VolumeX className="w-4 h-4 text-[#f5c542] shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Controle de volume"
                    className="volume-slider flex-1"
                  />
                  <Volume2 className="w-4 h-4 text-[#f5c542] shrink-0" />
                  <span className="w-9 text-right text-xs font-bold text-[#fff3b0] tabular-nums">
                    {isMuted ? 0 : volume}%
                  </span>
                </div>

                {/* Main Play / Mute / Sync Row */}
                <div className="flex items-center justify-around gap-3">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Ativar som' : 'Silenciar som'}
                    aria-pressed={isMuted}
                    title={isMuted ? 'Ativar som' : 'Silenciar'}
                    className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                      isMuted
                        ? 'bg-gradient-to-br from-[#ff4b4b] to-[#b80000] border-[#ff9e9e] text-white shadow-[0_0_18px_rgba(255,59,48,0.65)]'
                        : 'bg-white/[0.06] border-[#f5c542]/35 text-[#fffaf0] hover:bg-white/[0.12]'
                    }`}
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => void togglePlay()}
                    aria-label={isPlaying ? 'Pausar rádio' : 'Tocar rádio ao vivo'}
                    className={`w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-gold-liquid text-[#161104] border-2 border-[#fff3b0] flex items-center justify-center shadow-[0_8px_26px_rgba(245,197,66,0.45)] active:scale-92 transition-all cursor-pointer ${
                      isPlaying ? 'btn-play-active border-white scale-105' : 'hover:brightness-105'
                    }`}
                  >
                    {isPlaying ? (
                      <Pause className="w-7 h-7 fill-current" />
                    ) : (
                      <Play className="w-7 h-7 fill-current translate-x-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSyncClick}
                    aria-label="Sincronizar transmissão ao vivo"
                    title="Sincronizar Ao Vivo"
                    className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center border transition-all active:scale-90 cursor-pointer ${
                      syncSpinning
                        ? 'bg-gold-liquid border-white text-[#141005] shadow-[0_0_20px_rgba(255,223,100,0.85)]'
                        : 'bg-white/[0.06] border-[#f5c542]/35 text-[#fffaf0] hover:bg-white/[0.12]'
                    }`}
                  >
                    <RotateCw className={`w-5 h-5 ${syncSpinning ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Sleep Timer + Keep Tablet Screen Awake Row */}
                <div className="pt-3 border-t border-[#f5c542]/15 flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-1.5"
                    role="group"
                    aria-label="Temporizador para desligar"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#f5c542] mr-0.5 shrink-0" />
                    {SLEEP_OPTIONS.map((opt) => {
                      const isSelected =
                        opt.value === null
                          ? sleepMinutesRemaining === null
                          : sleepMinutesRemaining !== null &&
                            ((opt.value === 15 && sleepMinutesRemaining <= 15) ||
                              (opt.value === 30 &&
                                sleepMinutesRemaining > 15 &&
                                sleepMinutesRemaining <= 30) ||
                              (opt.value === 60 && sleepMinutesRemaining > 30));

                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setSleepMinutesRemaining(opt.value)}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                            isSelected
                              ? 'bg-[#f5c542] text-[#161104]'
                              : 'bg-white/5 text-[#d2c29e] hover:bg-white/10'
                          }`}
                        >
                          {opt.value !== null && isSelected && sleepMinutesRemaining !== null
                            ? `${sleepMinutesRemaining}m`
                            : opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {wakeLockSupported && (
                    <button
                      type="button"
                      onClick={() => void toggleWakeLock()}
                      aria-pressed={wakeLockActive}
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                        wakeLockActive
                          ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                          : 'bg-white/5 border border-transparent text-[#d2c29e] hover:bg-white/10'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 shrink-0" />
                      <span>Tela Acesa</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Quick Actions: Cast/Bluetooth, Voice Assistant, App Download, Favorite */}
              <div className="grid grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => openConnectModal('cast')}
                  className={`min-h-[60px] rounded-2xl border px-2 py-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition cursor-pointer ${
                    castState === 'connected'
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                      : 'border-[#67b7ff]/35 bg-[#67b7ff]/10 hover:bg-[#67b7ff]/18 text-[#e8f4ff]'
                  }`}
                >
                  {activeProtocol === 'bluetooth-sink' ? (
                    <Bluetooth className="w-4 h-4 text-[#67b7ff]" />
                  ) : (
                    <Cast className="w-4 h-4 text-[#67b7ff]" />
                  )}
                  <span className="text-[11px] font-bold whitespace-nowrap">
                    {castState === 'connected' ? 'Ativo' : 'Cast / BT'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    voiceSupported ? toggleVoiceCommand() : openConnectModal('voice')
                  }
                  aria-pressed={isListeningVoice}
                  className={`min-h-[60px] rounded-2xl border px-2 py-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition cursor-pointer ${
                    isListeningVoice
                      ? 'bg-red-500/25 border-red-400 text-red-100 shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                      : 'border-[#f5c542]/28 bg-white/[0.05] hover:bg-white/[0.1] text-[#d2c29e]'
                  }`}
                >
                  {isListeningVoice ? (
                    <MicOff className="w-4 h-4 text-red-300" />
                  ) : (
                    <Mic className="w-4 h-4 text-[#f5c542]" />
                  )}
                  <span className="text-[11px] font-bold whitespace-nowrap">
                    {isListeningVoice ? 'Ouvindo' : 'Voz'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadApp()}
                  className="min-h-[60px] rounded-2xl border border-[#f5c542]/45 bg-gold-liquid text-[#161104] px-2 py-2.5 flex flex-col items-center justify-center gap-1 shadow-[0_6px_16px_rgba(245,197,66,0.28)] hover:brightness-105 active:scale-95 transition cursor-pointer"
                >
                  {isInstalled ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span className="text-[11px] font-extrabold whitespace-nowrap">
                    {isInstalled ? 'Instalado' : 'Baixar App'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleFavorite}
                  aria-pressed={isFavorite}
                  className={`min-h-[60px] rounded-2xl border px-2 py-2.5 flex flex-col items-center justify-center gap-1 active:scale-95 transition cursor-pointer ${
                    isFavorite
                      ? 'bg-gradient-to-br from-[#ff3b30]/35 to-[#b40014]/25 border-[#ff6b63] text-white shadow-[0_0_16px_rgba(255,59,48,0.4)]'
                      : 'border-[#f5c542]/25 bg-white/[0.04] hover:bg-white/[0.09] text-[#d2c29e]'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isFavorite ? 'fill-[#ff4b4b] text-[#ff4b4b]' : 'text-[#f5c542]'
                    }`}
                  />
                  <span className="text-[11px] font-bold whitespace-nowrap">
                    {isFavorite ? 'Favorita' : 'Favoritar'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Hidden HTML5 Audio Stream configured for background playback */}
      <audio
        ref={audioRef}
        src={STREAM_URL}
        preload="none"
        playsInline
        crossOrigin="anonymous"
      />

      {/* Connectivity Hub Modal (Google Cast, AirPlay, Bluetooth, Voice Assistants & QR) */}
      <ConnectDeviceModal
        isOpen={connectModalOpen}
        initialTab={connectModalTab}
        onClose={() => setConnectModalOpen(false)}
        onShare={() => void handleShareGeneral()}
        castState={castState}
        activeProtocol={activeProtocol}
        connectedDeviceName={connectedDeviceName}
        airPlayAvailable={airPlayAvailable}
        audioOutputs={audioOutputs}
        selectedSinkId={selectedSinkId}
        outputPickerSupported={outputPickerSupported}
        castFeedback={castFeedback}
        voiceSupported={voiceSupported}
        isListeningVoice={isListeningVoice}
        voiceFeedback={voiceFeedback}
        onStartCast={() => void startCast()}
        onStopCast={stopCast}
        onSelectOutput={(id) => void selectAudioOutputDevice(id)}
        onRefreshOutputs={() => void refreshAudioOutputs()}
        onToggleVoice={toggleVoiceCommand}
      />

      {/* Google Search Grounding Modal */}
      <MusicSearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        track={track}
        programName={currentProgram.name}
      />
    </div>
  );
}
