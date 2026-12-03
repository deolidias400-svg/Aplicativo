import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface GroundingSource {
  title: string;
  uri: string;
}

interface RadioContext {
  song?: string;
  artist?: string;
  album?: string;
  program?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada em Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGroundingSources(
  chunks: Array<{ web?: { uri?: string; title?: string } }> | undefined
): GroundingSource[] {
  if (!chunks || !Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim() || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: title || uri, uri });
    }
  }
  return sources;
}

function buildSystemInstruction(context?: RadioContext): string {
  const nowPlayingNote =
    context?.song || context?.artist
      ? `\nContexto atual do player ao vivo: Música "${context.song || 'Desconhecida'}", Artista "${context.artist || 'Desconhecido'}", Disco/Álbum "${context.album || 'Não informado'}", Programa no ar "${context.program || 'Intercontinental Web Radio'}".`
      : '';

  return (
    'Você é o Assistente Inteligente da Intercontinental Web Radio (Aplicativo Oficial). ' +
    'Responda sempre em português do Brasil de maneira natural, objetiva e amigável. ' +
    'Ajude ouvintes com curiosidades sobre cantores, bandas, discos, letras, lançamentos musicais, ' +
    'notícias recentes da música e dúvidas sobre a programação da rádio. ' +
    'Mantenha as respostas bem estruturadas, claras para leitura em smartphone e tablet, e sem jargões técnicos.' +
    nowPlayingNote
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Multi-turn Gemini Chatbot (gemini-4-hydrogen with Google Search OR gemini-3.1-flash-lite fast mode)
  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const { messages, mode, context } = req.body as {
        messages?: ChatMessageInput[];
        mode?: 'search' | 'fast';
        context?: RadioContext;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Envie ao menos uma mensagem para conversar.' });
        return;
      }

      const validMessages = messages.filter(
        (m) => (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim().length > 0
      );

      if (validMessages.length === 0 || validMessages[validMessages.length - 1].role !== 'user') {
        res.status(400).json({ error: 'A última mensagem deve ser enviada pelo usuário.' });
        return;
      }

      const ai = getGeminiClient();
      const useFastModel = mode === 'fast';
      const model = useFastModel ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
      const systemInstruction = buildSystemInstruction(context);

      const history = validMessages.slice(0, -1).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));
      const latestMessage = validMessages[validMessages.length - 1].text;

      const chat = ai.chats.create({
        model,
        history,
        config: {
          systemInstruction,
          ...(useFastModel ? {} : { tools: [{ googleSearch: {} }] }),
        },
      });

      const response = await chat.sendMessage({ message: latestMessage });
      const reply = response.text?.trim() || 'Não consegui formular uma resposta agora.';
      const sources = extractGroundingSources(
        response.candidates?.[0]?.groundingMetadata?.groundingChunks
      );

      res.json({ reply, model, sources });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      const message =
        errorObj.message || 'Erro ao consultar o assistente da rádio. Tente novamente em instantes.';
      res.status(status).json({ error: message });
    }
  });

  // Google Search Grounding endpoint for live song / artist / music news
  app.post('/api/search-music', async (req: Request, res: Response) => {
    try {
      const { query, artist, song, program } = req.body as {
        query?: string;
        artist?: string;
        song?: string;
        program?: string;
      };

      const searchTopic =
        query?.trim() ||
        (artist && song
          ? `Fale sobre o artista "${artist}" e a música "${song}", incluindo disco/álbum original, ano de lançamento e uma curiosidade atual.`
          : '');

      if (!searchTopic) {
        res.status(400).json({ error: 'Informe um tema, artista ou música para pesquisar.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: searchTopic,
        config: {
          systemInstruction: buildSystemInstruction({ artist, song, program }),
          tools: [{ googleSearch: {} }],
        },
      });

      const summary = response.text?.trim() || 'Nenhum detalhe encontrado no momento.';
      const sources = extractGroundingSources(
        response.candidates?.[0]?.groundingMetadata?.groundingChunks
      );

      res.json({ summary, sources });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      const message = errorObj.message || 'Erro ao buscar informações atualizadas no Google.';
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-hmr-ws-client',
          enforce: 'pre',
          transform(code, id) {
            const normalizedId = id.split('?')[0].replace(/\\/g, '/');
            if (normalizedId.endsWith('vite/dist/client/client.mjs')) {
              const replaced = code.replace(
                /const createWebSocketModuleRunnerTransport = \(options\) => \{[\s\S]*?\n\};/,
                `const createWebSocketModuleRunnerTransport = () => ({
  connect({ onMessage }) {
    onMessage({ type: "connected" });
  },
  disconnect() {},
  send() {}
});`
              );
              return { code: replaced, map: null };
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Intercontinental Web Radio server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
