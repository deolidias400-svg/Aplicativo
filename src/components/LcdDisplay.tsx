import React, { useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { LcdTheme } from '../hooks/useRadioPlayer';

interface LcdDisplayProps {
  lcdTheme: LcdTheme;
  onChangeTheme: (theme: LcdTheme) => void;
  isPlaying: boolean;
  isMuted: boolean;
  isReconnecting: boolean;
  isOnline: boolean;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  freqDataRef: React.MutableRefObject<Uint8Array<ArrayBuffer> | null>;
  useRealAudioRef: React.MutableRefObject<boolean>;
}

const LCD_THEMES: { id: LcdTheme; label: string; swatchClass: string }[] = [
  { id: 'gold', label: 'Display Ouro', swatchClass: 'bg-[#f5c542]' },
  { id: 'cyan', label: 'Display Ciano', swatchClass: 'bg-[#29d8e8]' },
  { id: 'emerald', label: 'Display Esmeralda', swatchClass: 'bg-[#37d647]' },
];

export const LcdDisplay: React.FC<LcdDisplayProps> = ({
  lcdTheme,
  onChangeTheme,
  isPlaying,
  isMuted,
  isReconnecting,
  isOnline,
  analyserRef,
  freqDataRef,
  useRealAudioRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);
  const [imgError, setImgError] = useState(false);
  const [clock, setClock] = useState(() => {
    const now = new Date();
    return {
      date: `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`,
    };
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock({
        date: `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`,
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`,
      });
    };
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const renderSpectrum = () => {
      rafId = requestAnimationFrame(renderSpectrum);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = 26;
      const gap = 4;
      const totalGap = gap * (barCount - 1);
      const barWidth = (w - totalGap - 8) / barCount;
      const startX = 4;

      if (isPlaying && !isMuted && isOnline) {
        phaseRef.current += 0.14;
        const phase = phaseRef.current;
        let hasSignal = false;

        if (useRealAudioRef.current && analyserRef.current && freqDataRef.current) {
          analyserRef.current.getByteFrequencyData(freqDataRef.current);
          hasSignal = freqDataRef.current.some((v) => v > 4);
        }

        for (let i = 0; i < barCount; i++) {
          let norm = 0;
          if (useRealAudioRef.current && hasSignal && freqDataRef.current) {
            const binIndex = Math.min(
              freqDataRef.current.length - 1,
              Math.floor((i / barCount) * freqDataRef.current.length * 0.75)
            );
            norm = freqDataRef.current[binIndex] / 255;
          } else {
            const waveA = Math.abs(Math.sin(phase + i * 0.35));
            const waveB = Math.abs(Math.cos(phase * 0.65 - i * 0.22));
            const beat = 0.55 + 0.45 * Math.abs(Math.sin(phase * 0.5));
            norm = Math.min(1, (waveA * 0.6 + waveB * 0.4) * beat);
          }

          const barHeight = Math.max(4, norm * (h - 6));
          const x = startX + i * (barWidth + gap);
          const y = h - barHeight - 2;

          const grad = ctx.createLinearGradient(0, h - 2, 0, 2);
          grad.addColorStop(0, '#00f2fe');
          grad.addColorStop(0.35, '#22e584');
          grad.addColorStop(0.7, '#ffd000');
          grad.addColorStop(1, '#ff3b5c');

          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barWidth, barHeight);

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, barWidth, 2);
        }
      } else {
        for (let i = 0; i < barCount; i++) {
          const x = startX + i * (barWidth + gap);
          ctx.fillStyle = 'rgba(255, 223, 100, 0.28)';
          ctx.fillRect(x, h - 5, barWidth, 3);
        }
      }
    };

    renderSpectrum();
    return () => cancelAnimationFrame(rafId);
  }, [analyserRef, freqDataRef, isMuted, isOnline, isPlaying, useRealAudioRef]);

  const spectrumStatusText = !isOnline
    ? 'SEM INTERNET'
    : isReconnecting
      ? 'RECONECTANDO'
      : isPlaying
        ? isMuted
          ? 'SILENCIADO'
          : 'ÁUDIO AO VIVO'
        : 'EM ESPERA';

  return (
    <section
      data-lcd={lcdTheme}
      aria-label="Display LCD da Rádio"
      className="lcd-panel-surface relative rounded-[20px] p-3 sm:p-3.5 overflow-hidden"
    >
      <div className="lcd-pixel-grid absolute inset-0 pointer-events-none z-10" aria-hidden="true" />

      <div className="relative z-20 flex flex-col gap-2.5">
        {/* Top bar: Data · Hora · Seletor de cor LCD */}
        <div
          className="flex items-center justify-between gap-2 pb-1.5 border-b font-lcd text-[11px] sm:text-xs font-extrabold"
          style={{ borderColor: 'var(--lcd-ink-soft)', color: 'var(--lcd-ink)' }}
        >
          <span className="tabular-nums">{clock.date}</span>
          <span className="tabular-nums">{clock.time}</span>
          <div className="flex items-center gap-1.5" role="group" aria-label="Cor do Display LCD">
            {LCD_THEMES.map((t) => {
              const active = lcdTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTheme(t.id)}
                  aria-label={t.label}
                  aria-pressed={active}
                  title={t.label}
                  className={`relative flex items-center justify-center w-7 h-7 sm:w-6 sm:h-6 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black transition-transform ${
                    active ? 'scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 ${t.swatchClass} ${
                      active ? 'ring-2 ring-white/80' : ''
                    }`}
                    style={{ borderColor: 'var(--lcd-ink)' }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Studio Artwork Frame */}
        <div
          className="relative w-full h-44 sm:h-52 md:h-60 lg:h-64 rounded-xl overflow-hidden shadow-inner"
          style={{ border: '1.5px solid var(--lcd-ink)' }}
        >
          {!imgError ? (
            <img
              src="/src/assets/images/studio_gold_wallpaper_1796339699028.jpg"
              alt="Estúdio Intercontinental Web Radio"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover contrast-[1.06] saturate-[1.12]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2a200b] via-[#120e05] to-[#080705] flex flex-col items-center justify-center gap-2 text-[#f5c542]">
              <Radio className="w-10 h-10" />
              <span className="font-lcd text-xs tracking-wider">INTERCONTINENTAL STUDIO</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
          <div
            className="absolute bottom-2.5 left-3 font-lcd text-[10px] font-bold tracking-wider text-amber-100/95 drop-shadow"
          >
            LIQUID GOLD EDITION
          </div>
        </div>

        {/* Color Spectrum Analyzer */}
        <div
          className="rounded-[11px] bg-[#0a0a0a]/92 px-2.5 py-2"
          style={{ border: '1.5px solid var(--lcd-ink)' }}
        >
          <div className="flex items-center justify-between font-lcd text-[9px] font-extrabold text-[#ffe885] tracking-wider mb-1">
            <span>ANALISADOR DE ESPECTRO</span>
            <span>{spectrumStatusText}</span>
          </div>
          <canvas
            ref={canvasRef}
            width={360}
            height={68}
            className="w-full h-[60px] sm:h-[68px] block rounded-md"
          />
        </div>
      </div>
    </section>
  );
};
