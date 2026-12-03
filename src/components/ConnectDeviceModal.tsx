import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bluetooth,
  Cast,
  Check,
  Copy,
  Download,
  Mic,
  MicOff,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
  Speaker,
  Tablet,
  Volume2,
  X,
} from 'lucide-react';
import { AudioOutputDevice, CastProtocol } from '../hooks/useAudioCasting';
import { usePWAInstall } from '../hooks/usePWAInstall';

export type ConnectModalTab = 'cast' | 'voice' | 'qr';

interface ConnectDeviceModalProps {
  isOpen: boolean;
  initialTab?: ConnectModalTab;
  onClose: () => void;
  onShare: () => void;
  castState: 'disconnected' | 'connecting' | 'connected';
  activeProtocol: CastProtocol;
  connectedDeviceName: string;
  airPlayAvailable: boolean;
  audioOutputs: AudioOutputDevice[];
  selectedSinkId: string;
  outputPickerSupported: boolean;
  castFeedback: string;
  voiceSupported: boolean;
  isListeningVoice: boolean;
  voiceFeedback: string;
  onStartCast: () => void;
  onStopCast: () => void;
  onSelectOutput: (deviceId?: string) => void;
  onRefreshOutputs: () => void;
  onToggleVoice: () => void;
}

export const ConnectDeviceModal: React.FC<ConnectDeviceModalProps> = ({
  isOpen,
  initialTab = 'cast',
  onClose,
  onShare,
  castState,
  activeProtocol,
  connectedDeviceName,
  airPlayAvailable,
  audioOutputs,
  selectedSinkId,
  outputPickerSupported,
  castFeedback,
  voiceSupported,
  isListeningVoice,
  voiceFeedback,
  onStartCast,
  onStopCast,
  onSelectOutput,
  onRefreshOutputs,
  onToggleVoice,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<ConnectModalTab>(initialTab);
  const [copiedAppLink, setCopiedAppLink] = useState(false);
  const [copiedAutoplayLink, setCopiedAutoplayLink] = useState(false);

  // Sync tab when opened with a specific initialTab
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  const appUrl = typeof window !== 'undefined' ? window.location.href : '';
  const assistantShortcutUrl = baseUrl ? `${baseUrl}?action=play` : '';

  const handleCopy = async (text: string, type: 'app' | 'shortcut') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'app') {
        setCopiedAppLink(true);
        window.setTimeout(() => setCopiedAppLink(false), 2200);
      } else {
        setCopiedAutoplayLink(true);
        window.setTimeout(() => setCopiedAutoplayLink(false), 2200);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-[#141008] border-t-2 sm:border-2 border-[#d4af37]/75 text-[#fffaf0] shadow-[0_-12px_45px_rgba(0,0,0,0.88)] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#f5c542]/40" />
        </div>

        {/* Fixed Header + Segmented Tabs */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-[#f5c542]/20 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="connect-modal-title" className="text-lg sm:text-xl font-extrabold text-[#fff9e6]">
                Central de Conectividade
              </h2>
              <p className="text-xs sm:text-sm text-[#d2c29e] mt-0.5">
                Bluetooth, Google Cast, AirPlay, Assistentes de Voz e QR Code
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar central de conectividade"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/5 border border-[#f5c542]/30 text-[#fffaf0] hover:bg-white/10 active:scale-95 transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/50 border border-[#f5c542]/20"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cast'}
              onClick={() => setActiveTab('cast')}
              className={`min-h-[42px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'cast'
                  ? 'bg-gold-liquid text-[#161104] shadow-sm'
                  : 'text-[#d2c29e] hover:text-[#fffaf0]'
              }`}
            >
              <Cast className="w-4 h-4 shrink-0" />
              <span>Cast & Bluetooth</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'voice'}
              onClick={() => setActiveTab('voice')}
              className={`min-h-[42px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'voice'
                  ? 'bg-gold-liquid text-[#161104] shadow-sm'
                  : 'text-[#d2c29e] hover:text-[#fffaf0]'
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>Assistentes</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'qr'}
              onClick={() => setActiveTab('qr')}
              className={`min-h-[42px] px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'qr'
                  ? 'bg-gold-liquid text-[#161104] shadow-sm'
                  : 'text-[#d2c29e] hover:text-[#fffaf0]'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>QR & App</span>
            </button>
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-5">
          {activeTab === 'cast' && (
            <>
              {/* Google Cast / AirPlay Section */}
              <div className="rounded-2xl bg-[#1e180c]/90 border border-[#f5c542]/30 p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#f5c542]/15 border border-[#f5c542]/35 flex items-center justify-center text-[#f5c542] shrink-0">
                      <Cast className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#fff3b0]">
                        {airPlayAvailable ? 'AirPlay & Google Cast' : 'Google Cast / Caixas Wi-Fi'}
                      </h3>
                      <p className="text-xs text-[#d2c29e] mt-0.5 leading-relaxed">
                        {castState === 'connected'
                          ? `Transmitindo agora para: ${connectedDeviceName || 'Dispositivo externo'}`
                          : 'Envie o áudio ao vivo para Chromecast, Smart TV, Google Nest ou caixas AirPlay.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onStartCast}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-gold-liquid text-[#161104] text-xs sm:text-sm font-extrabold border border-[#fff3b0] flex items-center justify-center gap-2 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
                  >
                    <Cast className="w-4 h-4 shrink-0" />
                    <span>
                      {castState === 'connected'
                        ? 'Trocar Dispositivo'
                        : airPlayAvailable
                          ? 'Selecionar AirPlay / Cast'
                          : 'Transmitir (Google Cast)'}
                    </span>
                  </button>

                  {castState === 'connected' && activeProtocol !== 'none' && (
                    <button
                      type="button"
                      onClick={onStopCast}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-red-500/20 border border-red-400/50 text-red-100 text-xs sm:text-sm font-bold hover:bg-red-500/30 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
                    >
                      Desconectar
                    </button>
                  )}
                </div>

                {castFeedback && (
                  <p className="text-xs text-[#fff3b0] bg-black/35 rounded-xl px-3 py-2 border border-[#f5c542]/20">
                    {castFeedback}
                  </p>
                )}
              </div>

              {/* Bluetooth & Audio Outputs Section */}
              <div className="rounded-2xl bg-white/[0.04] border border-[#f5c542]/22 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Bluetooth className="w-5 h-5 text-[#67b7ff] shrink-0" />
                    <div>
                      <h3 className="text-sm font-extrabold text-[#fff3b0]">
                        Bluetooth e Saídas de Áudio
                      </h3>
                      <p className="text-xs text-[#d2c29e]">
                        Direcione o som para fones, caixa Bluetooth ou som automotivo.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshOutputs}
                    aria-label="Atualizar lista de saídas de áudio"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 border border-[#f5c542]/25 flex items-center justify-center text-[#f5c542] hover:bg-white/10 active:scale-95 transition cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {outputPickerSupported && (
                  <button
                    type="button"
                    onClick={() => onSelectOutput()}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-[#67b7ff]/40 text-[#e8f4ff] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Speaker className="w-4 h-4 text-[#67b7ff] shrink-0" />
                    <span>Escolher Caixa ou Fone Bluetooth</span>
                  </button>
                )}

                {audioOutputs.length > 0 && (
                  <div className="divide-y divide-[#f5c542]/15 rounded-xl bg-black/30 border border-[#f5c542]/15 overflow-hidden">
                    {audioOutputs.map((output) => {
                      const isSelected = selectedSinkId === output.deviceId;
                      return (
                        <button
                          key={output.deviceId}
                          type="button"
                          onClick={() => onSelectOutput(output.deviceId)}
                          className={`w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                            isSelected ? 'bg-[#f5c542]/15 text-[#fff9e6]' : 'hover:bg-white/5 text-[#d2c29e]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {output.isBluetoothLikely ? (
                              <Bluetooth className="w-4 h-4 text-[#67b7ff] shrink-0" />
                            ) : (
                              <Volume2 className="w-4 h-4 text-[#f5c542] shrink-0" />
                            )}
                            <span className="text-xs sm:text-sm font-semibold truncate">
                              {output.label}
                            </span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#f5c542] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] text-[#d2c29e]/90 leading-relaxed">
                  Dica para celular e tablet: ao conectar fones Bluetooth, carro (CarPlay/Android Auto) ou caixa de som nas configurações do aparelho, o áudio e os botões Play/Pause da tela de bloqueio sincronizam automaticamente.
                </p>
              </div>
            </>
          )}

          {activeTab === 'voice' && (
            <>
              {/* In-App Voice Control */}
              <div className="rounded-2xl bg-[#1e180c]/90 border border-[#f5c542]/30 p-4 flex flex-col gap-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#f5c542]/15 border border-[#f5c542]/35 flex items-center justify-center text-[#f5c542] shrink-0">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#fff3b0]">
                      Controle por Voz no Aplicativo
                    </h3>
                    <p className="text-xs text-[#d2c29e] mt-0.5 leading-relaxed">
                      Fale comandos em português como <strong>&ldquo;Tocar&rdquo;</strong>, <strong>&ldquo;Pausar&rdquo;</strong>, <strong>&ldquo;Aumentar volume&rdquo;</strong>, <strong>&ldquo;Transmitir&rdquo;</strong> ou <strong>&ldquo;Qual música está tocando?&rdquo;</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onToggleVoice}
                  disabled={!voiceSupported}
                  className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2.5 transition cursor-pointer ${
                    !voiceSupported
                      ? 'bg-white/5 border border-white/10 text-[#d2c29e]/60 cursor-not-allowed'
                      : isListeningVoice
                        ? 'bg-red-500 text-white border border-red-300 shadow-[0_0_20px_rgba(239,68,68,0.55)]'
                        : 'bg-gold-liquid text-[#161104] border border-[#fff3b0] hover:brightness-105'
                  }`}
                >
                  {isListeningVoice ? (
                    <>
                      <MicOff className="w-4 h-4 shrink-0" />
                      <span>Ouvindo... Toque para cancelar</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 shrink-0" />
                      <span>{voiceSupported ? 'Falar Comando Agora' : 'Comando de Voz Indisponível'}</span>
                    </>
                  )}
                </button>

                {voiceFeedback && (
                  <p className="text-xs text-[#fff3b0] bg-black/40 rounded-xl px-3.5 py-2.5 border border-[#f5c542]/20">
                    {voiceFeedback}
                  </p>
                )}
              </div>

              {/* Siri Shortcuts / Google Assistant / Alexa Integration */}
              <div className="rounded-2xl bg-white/[0.04] border border-[#f5c542]/22 p-4 flex flex-col gap-3">
                <h3 className="text-sm font-extrabold text-[#fff3b0]">
                  Atalho para Siri, Google Assistente e NFC
                </h3>
                <p className="text-xs text-[#d2c29e] leading-relaxed">
                  Use este link direto em um <strong>Atalho da Siri</strong> (iPhone/iPad), <strong>Rotina do Google Assistente</strong> ou etiqueta NFC para abrir a rádio tocando automaticamente:
                </p>

                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 rounded-xl bg-black/45 border border-[#f5c542]/20 px-3 py-2.5 text-xs font-mono text-[#fff3b0] truncate">
                    {assistantShortcutUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(assistantShortcutUrl, 'shortcut')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-gold-liquid text-[#161104] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedAutoplayLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedAutoplayLink ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs text-[#d2c29e]">
                  <div className="p-3 rounded-xl bg-black/30">
                    <p className="font-bold text-[#fff3b0] mb-1">Siri (iPhone / iPad)</p>
                    <p className="leading-relaxed">
                      No app <strong>Atalhos</strong>, adicione a ação <em>Abrir URL</em> com o link acima e dê o nome <strong>&ldquo;Tocar Intercontinental&rdquo;</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30">
                    <p className="font-bold text-[#fff3b0] mb-1">Google Assistente / Nest</p>
                    <p className="leading-relaxed">
                      Crie uma rotina com frase de ativação e envie o áudio para caixas Nest usando o botão <strong>Google Cast</strong> na aba anterior.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'qr' && (
            <>
              {/* QR Code + Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-[#1e180c]/90 border border-[#f5c542]/25">
                <div className="p-3 bg-white rounded-2xl shadow-md shrink-0">
                  <QRCodeSVG
                    value={appUrl || 'https://intercontinentalwebradio'}
                    size={148}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#0b0904"
                  />
                </div>

                <div className="flex-1 w-full flex flex-col gap-3">
                  <div className="flex items-center gap-3 text-xs text-[#d2c29e]">
                    <Smartphone className="w-4 h-4 text-[#f5c542] shrink-0" />
                    <span>Aponte a câmera do outro celular ou tablet para abrir o aplicativo na hora.</span>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopy(appUrl, 'app')}
                      className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-gold-liquid text-[#161104] text-xs sm:text-sm font-extrabold border border-[#fff3b0] flex items-center justify-center gap-2 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
                    >
                      {copiedAppLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedAppLink ? 'Link Copiado' : 'Copiar Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onShare}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white/8 border border-[#f5c542]/35 text-[#fffaf0] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:bg-white/12 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#f5c542]" />
                      <span>Enviar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Install / Home Screen Guide */}
              <div className="rounded-2xl bg-white/[0.04] border border-[#f5c542]/20 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Tablet className="w-5 h-5 text-[#f5c542] shrink-0" />
                    <h3 className="text-sm font-bold text-[#fff3b0]">
                      {isInstalled ? 'Aplicativo Instalado' : 'Instalar na Tela Inicial'}
                    </h3>
                  </div>
                  {isInstallable && !isInstalled && (
                    <button
                      type="button"
                      onClick={() => void install()}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-gold-liquid text-[#161104] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Instalar Agora</span>
                    </button>
                  )}
                </div>

                {isInstalled ? (
                  <p className="text-xs text-[#d2c29e]">
                    Você já está usando o aplicativo instalado com reprodução em segundo plano, controles na tela de bloqueio e Bluetooth ativos.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#d2c29e]">
                    <div className={`p-3 rounded-xl bg-black/30 ${!isIOS ? 'ring-1 ring-[#f5c542]/30' : ''}`}>
                      <p className="font-bold text-[#fff3b0] mb-1">Android (Celular e Tablet)</p>
                      <p className="leading-relaxed">
                        Toque no botão <strong>Instalar App</strong> ou abra o menu <strong>⋮</strong> do Chrome e escolha <strong>Instalar aplicativo</strong>.
                      </p>
                    </div>
                    <div className={`p-3 rounded-xl bg-black/30 ${isIOS ? 'ring-1 ring-[#f5c542]/30' : ''}`}>
                      <p className="font-bold text-[#fff3b0] mb-1">iPhone e iPad (Safari)</p>
                      <p className="leading-relaxed">
                        Toque em <strong>Compartilhar</strong> na barra do Safari e selecione <strong>Adicionar à Tela de Início</strong>.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
