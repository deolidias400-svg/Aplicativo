import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Loader2, Search, X } from 'lucide-react';
import { TrackInfo } from '../hooks/useRadioPlayer';
import { GroundingSource } from './RadioAssistantChat';

interface MusicSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: TrackInfo;
  programName: string;
}

export const MusicSearchModal: React.FC<MusicSearchModalProps> = ({
  isOpen,
  onClose,
  track,
  programName,
}) => {
  const [query, setQuery] = useState('');
  const [summary, setSummary] = useState('');
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runSearch = async (customQuery?: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: customQuery?.trim() || undefined,
          artist: track.artist,
          song: track.title,
          program: programName,
        }),
      });

      const data = (await res.json()) as {
        summary?: string;
        sources?: GroundingSource[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Falha ao buscar dados no Google.');
      }

      setSummary(data.summary || '');
      setSources(data.sources || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao pesquisar no Google.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSummary('');
      setSources([]);
      setError('');
      void runSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, track.title, track.artist]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="music-search-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#141008] border-t-2 sm:border-2 border-[#d4af37]/75 text-[#fffaf0] shadow-[0_-12px_45px_rgba(0,0,0,0.88)] max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-[#f5c542]/40" />
        </div>

        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-[#f5c542]/20 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-[#f5c542] text-xs font-bold uppercase tracking-wider mb-1">
              <Globe className="w-4 h-4" />
              <span>Busca Google em Tempo Real</span>
            </div>
            <h2 id="music-search-title" className="text-lg font-extrabold text-[#fff9e6]">
              {track.title}
            </h2>
            <p className="text-xs text-[#d2c29e] mt-0.5">
              {track.artist} · {track.album}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pesquisa"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/5 border border-[#f5c542]/30 text-[#fffaf0] hover:bg-white/10 active:scale-95 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) void runSearch(query);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar artista, letra, show ou disco..."
              aria-label="Pesquisar no Google sobre música"
              className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-black/50 border border-[#f5c542]/30 px-3 text-xs sm:text-sm text-[#fffaf0] placeholder:text-[#d2c29e]/60 focus:outline-none focus:border-[#f5c542]"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] px-4 rounded-xl bg-gold-liquid text-[#161104] text-xs font-extrabold flex items-center gap-1.5 border border-[#fff3b0] disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>Buscar</span>
            </button>
          </form>

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-xs text-[#d2c29e]">
              <Loader2 className="w-6 h-6 animate-spin text-[#f5c542]" />
              <span>Consultando informações atualizadas no Google...</span>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-500/15 border border-red-400/45 p-4 text-xs text-red-100">
              {error}
            </div>
          ) : (
            <>
              {summary && (
                <div className="rounded-2xl bg-[#1e180c]/90 border border-[#f5c542]/25 p-4 text-xs sm:text-sm text-[#fffaf0] leading-relaxed whitespace-pre-wrap">
                  {summary}
                </div>
              )}

              {sources.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#f5c542]">
                    Fontes encontradas no Google
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-[#f5c542]/20 flex items-center justify-between gap-2 text-xs text-[#fff3b0] transition"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
