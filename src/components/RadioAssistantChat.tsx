import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, Loader2, Send, Sparkles, Trash2, Zap } from 'lucide-react';
import { TrackInfo } from '../hooks/useRadioPlayer';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: GroundingSource[];
  isError?: boolean;
}

interface RadioAssistantChatProps {
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  track: TrackInfo;
  programName: string;
}

export const RadioAssistantChat: React.FC<RadioAssistantChatProps> = ({
  messages,
  onMessagesChange,
  track,
  programName,
}) => {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'search' | 'fast'>('search');
  const [loading, setLoading] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextThread = [...messages, userMsg];
    onMessagesChange(nextThread);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const apiMessages = nextThread
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          mode,
          context: {
            song: track.title,
            artist: track.artist,
            album: track.album,
            program: programName,
          },
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        sources?: GroundingSource[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Falha ao consultar o assistente.');
      }

      const modelMsg: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: data.reply || 'Sem resposta no momento.',
        sources: data.sources || [],
      };
      onMessagesChange((prev) => [...prev, modelMsg]);
    } catch (err: unknown) {
      const errorText = err instanceof Error ? err.message : 'Erro de conexão com o assistente.';
      onMessagesChange((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: errorText,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    track.artist !== 'Intercontinental Web Radio'
      ? `Quem é ${track.artist} e qual a história da música "${track.title}"?`
      : 'Quais são os maiores sucessos internacionais tocados hoje?',
    'Novidades e lançamentos musicais desta semana',
    'Recomende 3 músicas parecidas com o que está tocando',
  ];

  return (
    <section
      aria-label="Chat inteligente da rádio"
      className="rounded-2xl bg-gradient-to-br from-[#241d0e]/92 to-[#100d07]/96 border border-[#f5c542]/35 p-3.5 flex flex-col gap-2.5 h-[290px] sm:h-[310px]"
    >
      {/* Top Mode Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f5c542]/18 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/50 border border-[#f5c542]/20">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              mode === 'search'
                ? 'bg-[#f5c542] text-[#161104]'
                : 'text-[#d2c29e] hover:text-[#fffaf0]'
            }`}
          >
            <Globe className="w-3 h-3 shrink-0" />
            <span>Busca Google</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('fast')}
            className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              mode === 'fast'
                ? 'bg-[#f5c542] text-[#161104]'
                : 'text-[#d2c29e] hover:text-[#fffaf0]'
            }`}
          >
            <Zap className="w-3 h-3 shrink-0" />
            <span>Rápido</span>
          </button>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => onMessagesChange([])}
            aria-label="Limpar conversa"
            title="Limpar conversa"
            className="min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold text-[#d2c29e] hover:text-[#fffaf0] hover:bg-white/5 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpar</span>
          </button>
        )}
      </div>

      {/* Scrollable Chat Thread */}
      <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2.5">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col justify-between gap-2 py-1">
            <div className="flex items-start gap-2.5 text-xs text-[#d2c29e]">
              <Sparkles className="w-4 h-4 text-[#f5c542] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Pergunte sobre a música no ar, artistas, discos ou notícias atualizadas da música com busca no Google.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="text-left min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-[#f5c542]/20 text-[11px] font-semibold text-[#fff3b0] transition cursor-pointer truncate"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-1.5 max-w-[92%] ${
                msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'
              }`}
            >
              <div
                className={`rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-gold-liquid text-[#161104] font-semibold'
                    : msg.isError
                      ? 'bg-red-500/18 border border-red-400/45 text-red-100'
                      : 'bg-white/[0.07] border border-[#f5c542]/20 text-[#fffaf0]'
                }`}
              >
                {msg.text}
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-1">
                  {msg.sources.slice(0, 3).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#f5c542] hover:underline max-w-[200px]"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="self-start flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/[0.06] border border-[#f5c542]/20 text-xs text-[#fff3b0]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f5c542]" />
            <span>{mode === 'search' ? 'Pesquisando no Google...' : 'Respondendo...'}</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Message Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-2 pt-1 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pergunte sobre a música ou artista..."
          aria-label="Mensagem para o assistente da rádio"
          className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-black/50 border border-[#f5c542]/30 px-3 text-xs sm:text-sm text-[#fffaf0] placeholder:text-[#d2c29e]/60 focus:outline-none focus:border-[#f5c542]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Enviar mensagem"
          className="min-h-[44px] min-w-[44px] rounded-xl bg-gold-liquid text-[#161104] flex items-center justify-center border border-[#fff3b0] disabled:opacity-45 active:scale-95 transition cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
};
