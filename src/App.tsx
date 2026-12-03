import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Cast,
  Check,
  Clock,
  Disc3,
  Download,
  Heart,
  History,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  QrCode,
  Radio,
  RotateCw,
  Search,
  Share2,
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
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectModalTab, setConnectModalTab] = useState<ConnectModalTab>('cast');
  const [syncSpinning, setSyncSpinning] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [artistImgError, setArtistImgError] = useState(false);

  useEffect(() => {
    setArtistImgError(false);
  }, [artistImageUrl]);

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

  return (
    <div className="relative min-h-dvh w-full flex flex-col justify-between overflow-x-hidden">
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
          href="/"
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
                <Mic className={`w-4 h-4 shrink-0 ${isListeningVoice ? 'text-red-400' : 'text-[#f5c542]'}`} />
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
            {/* Left Stage: Multi-Color LCD Display */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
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
                  {shareFeedback ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>

              {/* Track + Program Metadata OR Recent History */}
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

                  {/* Google Search Grounding Trigger */}
                  <button
                    type="button"
                    onClick={() => setSearchModalOpen(true)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-[#f5c542]/30 text-xs font-bold text-[#fff3b0] flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
                    <span>Pesquisar sobre esta música no Google</span>
                  </button>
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
                <RadioAssistantChat
                  messages={chatMessages}
                  onMessagesChange={setChatMessages}
                  track={track}
                  programName={currentProgram.name}
                />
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
