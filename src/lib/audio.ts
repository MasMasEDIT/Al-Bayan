/**
 * Native Arabic Speech utility powered by Gemini TTS (/api/tts)
 * with slow, clear pedagogical intonation and browser Web Speech fallback.
 */

export type ArabicSpeechSpeed = 'very-slow' | 'slow' | 'normal';

export interface SpeakArabicOptions {
  speed?: ArabicSpeechSpeed;
  playbackRate?: number;
}

const clientAudioCache = new Map<string, string>();
let activeAudioElement: HTMLAudioElement | null = null;
let latestRequestId = 0;

export function stopArabicAudio(): void {
  latestRequestId += 1;
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // ignore cleanup errors
    }
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(text: string, rate: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ar-SA';
  utterance.rate = rate;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const arabicVoice = voices.find(
    (voice) => voice.lang.startsWith('ar') || voice.lang.includes('ar-SA')
  );
  if (arabicVoice) {
    utterance.voice = arabicVoice;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export async function speakArabic(
  text: string,
  options: SpeakArabicOptions = {}
): Promise<boolean> {
  const cleanText = (text || '').trim();
  if (!cleanText || typeof window === 'undefined') {
    return false;
  }

  const speed: ArabicSpeechSpeed = options.speed || 'slow';
  const defaultPlaybackRate =
    speed === 'very-slow' ? 0.85 : speed === 'normal' ? 1.0 : 0.94;
  const playbackRate = options.playbackRate ?? defaultPlaybackRate;

  stopArabicAudio();
  const myRequestId = latestRequestId;

  const cacheKey = `${speed}::${cleanText}`;

  const playDataUrl = async (dataUrl: string) => {
    if (myRequestId !== latestRequestId) return false;
    const audio = new Audio(dataUrl);
    audio.preservesPitch = true;
    audio.playbackRate = playbackRate;
    activeAudioElement = audio;
    audio.onended = () => {
      if (activeAudioElement === audio) {
        activeAudioElement = null;
      }
    };
    await audio.play();
    return true;
  };

  try {
    const cachedUrl = clientAudioCache.get(cacheKey);
    if (cachedUrl) {
      return await playDataUrl(cachedUrl);
    }

    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, speed }),
    });

    if (myRequestId !== latestRequestId) {
      return false;
    }

    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!data?.audioBase64) {
      throw new Error('Missing audioBase64 in TTS response');
    }

    const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
    if (clientAudioCache.size > 100) {
      const oldest = clientAudioCache.keys().next().value;
      if (oldest) clientAudioCache.delete(oldest);
    }
    clientAudioCache.set(cacheKey, dataUrl);

    return await playDataUrl(dataUrl);
  } catch (err) {
    if (myRequestId !== latestRequestId) {
      return false;
    }
    console.warn('Gemini TTS fallback to browser speechSynthesis:', err);
    const fallbackRate = speed === 'very-slow' ? 0.58 : speed === 'normal' ? 0.85 : 0.7;
    return speakWithBrowserFallback(cleanText, fallbackRate);
  }
}

