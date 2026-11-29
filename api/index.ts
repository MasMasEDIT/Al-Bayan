import express, { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json({ limit: '2mb' }));

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

// Initialize Gemini SDK with server-side API Key and required telemetry User-Agent
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia di konfigurasi server (Settings > Secrets).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isTransientError(err: any): boolean {
  const msg = err?.message || String(err);
  const status = Number(err?.status || err?.code);
  return (
    status === 503 ||
    status === 500 ||
    status === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: { contents: any; config?: Record<string, any> }
) {
  const attempts: { model: string; delayMs: number }[] = [
    { model: GEMINI_MODEL, delayMs: 0 },
    { model: GEMINI_MODEL, delayMs: 900 },
    { model: GEMINI_FALLBACK_MODEL, delayMs: 1600 },
  ];

  let lastError: any;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }
    try {
      return await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: params.config,
      });
    } catch (err: any) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
      console.warn(`Transient Gemini error on ${attempt.model}, retrying...`, err?.message || err);
    }
  }
  throw lastError;
}

function extractJsonSafely<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function formatGeminiError(error: any, defaultMsg: string): { status: number; error: string; details: string } {
  const msg = error?.message || String(error);
  const statusCode = Number(error?.status || error?.code) || 500;

  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 500, error: msg, details: msg };
  }
  if (statusCode === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      error: 'API Key Gemini tidak valid atau ditolak. Periksa API key di panel Settings > Secrets.',
      details: msg,
    };
  }
  if (statusCode === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      error: 'Kuota permintaan AI sedang penuh (429). Tunggu beberapa saat lalu coba lagi.',
      details: msg,
    };
  }
  if (statusCode === 503 || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      error: 'Server AI sedang mengalami lonjakan permintaan sementara (503). Silakan tunggu beberapa detik lalu coba kirim ulang.',
      details: msg,
    };
  }
  if (statusCode === 404 || msg.includes('NOT_FOUND')) {
    return {
      status: 404,
      error: 'Model AI yang diminta tidak ditemukan atau sudah tidak tersedia.',
      details: msg,
    };
  }
  return {
    status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    error: defaultMsg,
    details: msg,
  };
}

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    model: GEMINI_MODEL,
    timestamp: new Date().toISOString(),
    geminiConfigured: !!process.env.GEMINI_API_KEY,
  });
});

// Interactive AI Tutor endpoint (Ustadz Al-Bayan)
app.post('/api/tutor', async (req: Request, res: Response) => {
  try {
    const { message, history = [], topic = 'umum' } = req.body;

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Pesan (message) wajib diisi' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `Anda adalah "Ustadz Al-Bayan", guru dan tutor bahasa Arab ahli kurikulum Madrasah Aliyah (KMA 183 Kemenag RI) khususnya Buku Ajar "الحَجُّ وَالْعُمْرَةُ" (Haji dan Umrah - Semester Gasal / Kelas XII MA) karya Diko Saputra.
Gaya penyampaian:
1. Selalu sertakan teks Arab berharakat lengkap (fathah, kasrah, dhammah, sukun, tanwin, tasydid).
2. Sertakan cara baca (transliterasi latin) dan arti bahasa Indonesia di setiap contoh kalimat atau kosakata.
3. Kuasai materi pokok buku ajar: Mufrodat Haji & Umrah (Thawaf, Sa'i, Miqat, Ihram, Jamrah, Masjidil Haram, Masjid Nabawi, Zamzam, Mabit di Mina), Hiwar Salim & Jamil, teks "Al-'Umrah ma'a Usratii", serta kaidah Nahwu **Anwa'ul Khabar (أَنْوَاعُ الْخَبَرِ)**: Khabar Mufrad, Khabar Jumlah (Ismiyyah & Fi'liyyah beserta dhamir rabith), dan Khabar Syibhul Jumlah (Jar Majrur & Dzaraf), serta penyusunan paragraf (Tartibul Jumal).
4. Berikan penjelasan yang menyenangkan, mudah dipahami siswa MA, dan kontekstual ibadah Haji & Umrah.
5. Berikan apresiasi dan motivasi islami (seperti: "Mumtaz!", "Baarakallaahu fiik").
6. Format jawaban dengan rapi menggunakan Markdown (tebalkan kata kunci, gunakan bullet points).`;

    // Format chat history for context
    const contents: any[] = [];
    if (Array.isArray(history)) {
      for (const item of history.slice(-6)) {
        if (item.role && item.text) {
          contents.push({
            role: item.role === 'user' ? 'user' : 'model',
            parts: [{ text: item.text }],
          });
        }
      }
    }

    contents.push({
      role: 'user',
      parts: [
        {
          text: `[Topik: ${topic}]\nPertanyaan/Pesan murid: ${message}`,
        },
      ],
    });

    const response = await generateWithRetry(ai, {
      contents,
      config: {
        systemInstruction,
      },
    });

    res.json({
      reply: response.text || 'Maaf, ustadz belum bisa memberikan jawaban saat ini.',
    });
  } catch (error: any) {
    console.error('Error in /api/tutor:', error);
    const formatted = formatGeminiError(error, 'Terjadi kesalahan saat memproses jawaban tutor AI.');
    res.status(formatted.status).json({
      error: formatted.error,
      details: formatted.details,
    });
  }
});

// Analyze Arabic sentence (I'rab & Word-by-Word breakdown)
app.post('/api/analyze-sentence', async (req: Request, res: Response) => {
  try {
    const { sentence } = req.body;
    if (!sentence || typeof sentence !== 'string') {
      res.status(400).json({ error: 'Kalimat bahasa Arab wajib diisi' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `Analisis kalimat bahasa Arab berikut secara mendalam dan terstruktur untuk media belajar siswa Madrasah Aliyah Indonesia:
Kalimat: "${sentence}"

Sajikan kalimat lengkap berharakat, transliterasi latin, terjemahan Indonesia, jenis kalimat (Jumlah Ismiyyah atau Jumlah Fi'liyyah), rincian I'rab kata per kata, dan catatan kaidah penting (termasuk bila ada Mubtada' & Anwa'ul Khabar).`;

    const response = await generateWithRetry(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            original: { type: Type.STRING, description: 'Kalimat Arab lengkap berharakat.' },
            transliteration: { type: Type.STRING, description: 'Cara baca latin.' },
            translation: { type: Type.STRING, description: 'Terjemahan bahasa Indonesia yang wajar.' },
            sentenceType: { type: Type.STRING, description: "Jumlah Ismiyyah atau Jumlah Fi'liyyah." },
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  arabic: { type: Type.STRING },
                  transliteration: { type: Type.STRING },
                  type: { type: Type.STRING, description: "Isim / Fi'il / Huruf" },
                  meaning: { type: Type.STRING },
                  irab: { type: Type.STRING },
                },
                required: ['arabic', 'transliteration', 'type', 'meaning', 'irab'],
              },
            },
            grammarNotes: { type: Type.STRING },
          },
          required: ['original', 'transliteration', 'translation', 'sentenceType', 'words', 'grammarNotes'],
        },
      },
    });

    const parsed = extractJsonSafely(response.text, {
      original: sentence,
      transliteration: '',
      translation: '',
      sentenceType: 'Jumlah',
      words: [],
      grammarNotes: '',
    });
    res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/analyze-sentence:', error);
    const formatted = formatGeminiError(error, 'Gagal menganalisis kalimat.');
    res.status(formatted.status).json({
      error: formatted.error,
      details: formatted.details,
    });
  }
});

// Check user's Arabic writing or translation exercise
app.post('/api/check-writing', async (req: Request, res: Response) => {
  try {
    const { promptText, userSubmission, targetLanguage = 'arabic' } = req.body;

    if (!userSubmission) {
      res.status(400).json({ error: 'Latihan/tulisan wajib diisi' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `Sebagai guru bahasa Arab Madrasah Aliyah, periksa dan evaluasi latihan tulisan/terjemahan berikut:
Soal/Tantangan: "${promptText || 'Tulis dalam bahasa Arab atau terjemahkan'}"
Jawaban Siswa: "${userSubmission}"
Arah Latihan: ${targetLanguage === 'arabic' ? 'Menulis/Menerjemahkan ke Bahasa Arab' : 'Menerjemahkan ke Bahasa Indonesia'}`;

    const response = await generateWithRetry(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            isCorrect: { type: Type.BOOLEAN },
            feedback: { type: Type.STRING },
            correctedArabic: { type: Type.STRING },
            transliteration: { type: Type.STRING },
            indonesianTranslation: { type: Type.STRING },
            tips: { type: Type.STRING },
          },
          required: ['score', 'isCorrect', 'feedback', 'correctedArabic', 'transliteration', 'indonesianTranslation', 'tips'],
        },
      },
    });

    const parsed = extractJsonSafely(response.text, {});
    res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/check-writing:', error);
    const formatted = formatGeminiError(error, 'Gagal memeriksa tulisan.');
    res.status(formatted.status).json({
      error: formatted.error,
      details: formatted.details,
    });
  }
});

// Generate dynamic Arabic quiz questions
app.post('/api/generate-quiz', async (req: Request, res: Response) => {
  try {
    const { topic = "Mufrodat & Istima' الحج والعمرة (Haji dan Umrah)", level = 'menengah', count = 5 } = req.body;
    const safeCount = Math.min(Math.max(Number(count) || 5, 1), 15);

    const ai = getGeminiClient();

    const prompt = `Buatlah tepat ${safeCount} soal kuis pilihan ganda bahasa Arab bertema Madrasah Aliyah (Buku Ajar "الحَجُّ وَالْعُمْرَةُ" karya Diko Saputra) untuk topik "${topic}" dengan tingkat kesulitan "${level}".
Setiap soal wajib memiliki tepat 4 pilihan jawaban (options[0..3]) dan correctIndex berupa indeks 0, 1, 2, atau 3.
Sertakan teks Arab berharakat lengkap, cara baca (transliterasi), dan penjelasan jawaban dalam bahasa Indonesia.`;

    const response = await generateWithRetry(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            level: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.INTEGER },
                  question: { type: Type.STRING },
                  arabicPhrase: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['topic', 'level', 'questions'],
        },
      },
    });

    const parsed = extractJsonSafely(response.text, { topic, level, questions: [] });
    res.json(parsed);
  } catch (error: any) {
    console.error('Error in /api/generate-quiz:', error);
    const formatted = formatGeminiError(error, 'Gagal membuat soal kuis.');
    res.status(formatted.status).json({
      error: formatted.error,
      details: formatted.details,
    });
  }
});

// In-memory cache for generated Arabic TTS WAV audio (avoids redundant API calls on replay)
const ttsAudioCache = new Map<string, string>();
const TTS_CACHE_LIMIT = 150;

// Native Arabic Text-to-Speech endpoint (slow, clear pedagogical Fusha intonation)
app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    const { text, speed = 'slow' } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Teks Arab wajib diisi untuk audio.' });
      return;
    }

    const cleanText = text.trim().slice(0, 700);
    const cacheKey = `${speed}::${cleanText}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
      return;
    }

    const ai = getGeminiClient();

    const stylePrompt =
      speed === 'very-slow'
        ? 'Native Arabic teacher speaking Modern Standard Arabic (Fusha) very slowly, deliberately, and gently, enunciating every short vowel (harakat) and consonant clearly with clear pauses between words for beginner students.'
        : speed === 'normal'
        ? 'Native Arabic speaker speaking Modern Standard Arabic (Fusha) clearly, warmly, and naturally with accurate harakat articulation.'
        : 'Native Arabic teacher (Ustadz) speaking Modern Standard Arabic (Fusha) at a calm, unhurried, slow educational pace with warm intonation, crisp makharijul huruf, and clear pauses so Madrasah Aliyah students can follow easily.';

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Audio penutur tidak berhasil dihasilkan oleh layanan TTS.');
    }

    if (ttsAudioCache.size >= TTS_CACHE_LIMIT) {
      const oldestKey = ttsAudioCache.keys().next().value;
      if (oldestKey) ttsAudioCache.delete(oldestKey);
    }
    ttsAudioCache.set(cacheKey, base64Audio);

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
  } catch (error: any) {
    console.error('Error in /api/tts:', error);
    const formatted = formatGeminiError(error, 'Gagal menghasilkan audio penutur Arab.');
    res.status(formatted.status).json({
      error: formatted.error,
      details: formatted.details,
    });
  }
});

// Export default app (Vercel serverless format, without app.listen)
export default app;
