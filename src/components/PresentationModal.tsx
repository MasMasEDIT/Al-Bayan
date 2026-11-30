import React, { useEffect, useRef, useState } from 'react';
import { MeetingCurriculum, PertemuanId } from '../types';
import { speakArabic, stopArabicAudio } from '../lib/audio';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Volume2,
  X,
  BookOpen,
  Lightbulb,
  Square,
  List,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  Play,
  QrCode,
  Award,
} from 'lucide-react';

interface PresentationModalProps {
  meeting: MeetingCurriculum;
  allMeetings?: MeetingCurriculum[];
  initialSlideIndex?: number;
  onSelectMeeting?: (meetingId: PertemuanId) => void;
  onClose: () => void;
}

export const PresentationModal: React.FC<PresentationModalProps> = ({
  meeting,
  allMeetings,
  initialSlideIndex = 0,
  onSelectMeeting,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sequenceCancelRef = useRef<boolean>(false);

  const [slideIndex, setSlideIndex] = useState<number>(initialSlideIndex);
  const [showTeacherNote, setShowTeacherNote] = useState<boolean>(true);
  const [showTranslations, setShowTranslations] = useState<boolean>(true);
  const [showSlideOutline, setShowSlideOutline] = useState<boolean>(false);
  const [revealedPrompts, setRevealedPrompts] = useState<Record<string, boolean>>({});
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);

  const slides = meeting.slides;
  const activeSlide = slides[slideIndex] || slides[0];

  // Reset local slide state cleanly whenever the user switches Pertemuan or reopens modal
  useEffect(() => {
    sequenceCancelRef.current = true;
    stopArabicAudio();
    setActiveAudioKey(null);
    setSlideIndex(initialSlideIndex);
    setRevealedPrompts({});
    setShowSlideOutline(false);
  }, [meeting.id, initialSlideIndex]);

  const stopAllAudio = () => {
    sequenceCancelRef.current = true;
    stopArabicAudio();
    setActiveAudioKey(null);
  };

  const playSingleAudio = async (key: string, text: string) => {
    if (!text) return;
    if (activeAudioKey === key) {
      stopAllAudio();
      return;
    }
    sequenceCancelRef.current = true;
    stopArabicAudio();
    setActiveAudioKey(key);
    try {
      await speakArabic(text, { speed: 'slow' });
    } finally {
      setActiveAudioKey((prev) => (prev === key ? null : prev));
    }
  };

  const playPassageSequence = async (lines: { arabic: string }[]) => {
    if (activeAudioKey === 'passage-all') {
      stopAllAudio();
      return;
    }
    stopArabicAudio();
    sequenceCancelRef.current = false;
    setActiveAudioKey('passage-all');
    try {
      for (let i = 0; i < lines.length; i++) {
        if (sequenceCancelRef.current) break;
        setActiveAudioKey(`passage-${i}`);
        await speakArabic(lines[i].arabic, { speed: 'slow' });
      }
    } finally {
      if (!sequenceCancelRef.current) {
        setActiveAudioKey(null);
      }
    }
  };

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsNativeFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsNativeFullscreen(false);
      }
    } catch {
      // Fullscreen API may be restricted inside sandboxed iframes
      setIsNativeFullscreen(false);
    }
  };

  const handleExit = async () => {
    stopAllAudio();
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  const goPrev = () => {
    stopAllAudio();
    setSlideIndex((prev) => Math.max(0, prev - 1));
  };

  const goNext = () => {
    stopAllAudio();
    setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
  };

  const togglePromptReveal = (key: string) => {
    setRevealedPrompts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllPromptsOnSlide = () => {
    const prompts = activeSlide.interactivePrompts || [];
    if (prompts.length === 0) return;
    const allOpen = prompts.every((_, idx) => revealedPrompts[`${activeSlide.id}-${idx}`]);
    const nextState: Record<string, boolean> = { ...revealedPrompts };
    prompts.forEach((_, idx) => {
      nextState[`${activeSlide.id}-${idx}`] = !allOpen;
    });
    setRevealedPrompts(nextState);
  };

  useEffect(() => {
    if (containerRef.current && containerRef.current.requestFullscreen) {
      containerRef.current
        .requestFullscreen()
        .then(() => setIsNativeFullscreen(true))
        .catch(() => {});
    }

    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        sequenceCancelRef.current = true;
        stopArabicAudio();
        setActiveAudioKey(null);
        setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        sequenceCancelRef.current = true;
        stopArabicAudio();
        setActiveAudioKey(null);
        setSlideIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        sequenceCancelRef.current = true;
        stopArabicAudio();
        onClose();
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      sequenceCancelRef.current = true;
      stopArabicAudio();
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [slides.length, onClose]);

  const promptsOnSlide = activeSlide.interactivePrompts || [];
  const areAllPromptsRevealed =
    promptsOnSlide.length > 0 &&
    promptsOnSlide.every((_, idx) => revealedPrompts[`${activeSlide.id}-${idx}`]);

  const rubricTotal = (activeSlide.rubricItems || []).reduce((acc, item) => acc + item.weight, 0);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#07172b] text-white flex flex-col justify-between overflow-y-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Mode Presentasi ${meeting.title}`}
    >
      {/* Top Projector Control Bar */}
      <header className="px-4 sm:px-6 py-3.5 border-b border-sky-800/60 bg-[#04101d]/95 flex flex-wrap items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center shrink-0">
            <span className="font-arabic text-2xl leading-none">ب</span>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider truncate">
              Mode Presentasi Proyektor · Pertemuan {meeting.meetingNumber}
            </p>
            <h2 className="font-display font-bold text-sm sm:text-base text-white truncate max-w-[420px]">
              {meeting.maharahLabel} ({meeting.pagesRef})
            </h2>
          </div>
        </div>

        {/* Meeting Switcher (P1 - P4) */}
        {allMeetings && allMeetings.length > 1 && onSelectMeeting && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
            {allMeetings.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMeeting(m.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  m.id === meeting.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                P{m.meetingNumber}
              </button>
            ))}
          </div>
        )}

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowSlideOutline((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              showSlideOutline
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Daftar Slide ({slides.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTranslations((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              showTranslations
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-white/10 border-white/15 text-slate-300 hover:bg-white/20'
            }`}
          >
            {showTranslations ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showTranslations ? 'Terjemahan: Tampil' : 'Terjemahan: Tersembunyi'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTeacherNote((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              showTeacherNote
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{showTeacherNote ? 'Catatan Guru: On' : 'Catatan Guru: Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isNativeFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Normal</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Layar Penuh</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Slide Outline Quick-Jump Drawer */}
      {showSlideOutline && (
        <div className="bg-[#0a213d] border-b border-sky-700/70 px-6 py-4">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Navigasi Cepat Slide — {meeting.title}
              </p>
              <button
                type="button"
                onClick={() => setShowSlideOutline(false)}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Tutup Daftar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    stopAllAudio();
                    setSlideIndex(idx);
                    setShowSlideOutline(false);
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    idx === slideIndex
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/5 text-slate-100 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <p
                    className={`text-[11px] font-bold uppercase tracking-wide ${
                      idx === slideIndex ? 'text-slate-800' : 'text-sky-300'
                    }`}
                  >
                    Slide {idx + 1} · {s.stepLabel}
                  </p>
                  <p className="text-xs font-bold mt-0.5 line-clamp-1">{s.title}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main High-Contrast Slide Canvas */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:px-10 sm:py-8">
        <div className="w-full max-w-5xl bg-white text-slate-900 rounded-3xl shadow-2xl border border-amber-400/30 p-6 sm:p-9 space-y-6">
          {/* Slide Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-200">
            <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-800">
              {activeSlide.stepLabel}
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-500 tabular-nums">
              Slide {slideIndex + 1} dari {slides.length}
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight leading-tight">
              {activeSlide.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 font-medium">
              {activeSlide.subtitle}
            </p>
          </div>

          {/* 1. Arabic Spotlight Box + Native Slow Audio */}
          {activeSlide.arabic && (
            <div className="rounded-2xl bg-[#f8f7f2] border border-amber-300/80 p-5 sm:p-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => playSingleAudio('spotlight', activeSlide.arabic || '')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors cursor-pointer self-start shrink-0 whitespace-nowrap ${
                    activeAudioKey === 'spotlight'
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-sky-700 hover:bg-sky-800 text-white'
                  }`}
                >
                  {activeAudioKey === 'spotlight' ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      <span>Hentikan Audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Putar Audio Penutur Asli (Pelan)</span>
                    </>
                  )}
                </button>

                <span className="text-xs font-semibold text-amber-900">
                  Intonasi lambat &amp; jelas untuk diikuti murid bersama-sama
                </span>
              </div>

              <p
                dir="rtl"
                className="font-arabic text-2xl sm:text-4xl font-bold text-slate-950 text-right leading-[2.1] pt-1 select-text"
              >
                {activeSlide.arabic}
              </p>

              {showTranslations && (activeSlide.transliteration || activeSlide.meaning) && (
                <div className="pt-3.5 border-t border-amber-200/80 space-y-1">
                  {activeSlide.transliteration && (
                    <p className="text-sm sm:text-base font-mono font-semibold text-amber-900">
                      {activeSlide.transliteration}
                    </p>
                  )}
                  {activeSlide.meaning && (
                    <p className="text-sm sm:text-base font-bold text-slate-800">
                      {activeSlide.meaning}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. YouTube Embed + Textbook QR Scan (Pertemuan 1 Slide 3) */}
          {activeSlide.youtubeEmbed && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              <div className="lg:col-span-2 rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 flex flex-col">
                <div className="relative aspect-video w-full bg-slate-900">
                  <iframe
                    src={`https://www.youtube.com/embed/${activeSlide.youtubeEmbed.youtubeId}?rel=0`}
                    title="Video Pembelajaran Arabiyyah Bayna Yadaik 1"
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {activeSlide.youtubeEmbed.caption && (
                  <div className="px-4 py-2.5 bg-slate-900 text-slate-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                    <span>{activeSlide.youtubeEmbed.caption}</span>
                    {activeSlide.youtubeEmbed.youtubeUrl && (
                      <a
                        href={activeSlide.youtubeEmbed.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-bold"
                      >
                        <span>Buka di YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[#FAF4E8] border border-amber-300/80 p-4 flex flex-col items-center justify-between text-center gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 uppercase tracking-wide">
                    <QrCode className="w-4 h-4 text-amber-700" />
                    <span>QR Materi Hlm. 6</span>
                  </div>
                  <p className="text-xs text-slate-600 font-medium">
                    Pindai di ponsel siswa bila ingin menyimak ulang secara mandiri
                  </p>
                </div>

                {activeSlide.youtubeEmbed.qrUrl && (
                  <div className="w-40 h-40 rounded-xl bg-white p-2 border border-amber-200 shadow-xs overflow-hidden">
                    <img
                      src={activeSlide.youtubeEmbed.qrUrl}
                      alt="QR Code Video RPP Arabiyyah Bayna Yadaik"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}

                {activeSlide.youtubeEmbed.youtubeUrl && (
                  <a
                    href={activeSlide.youtubeEmbed.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Buka Tautan Video</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* 3. Image Grid (10 Kosakata RPP P1, 4 Mufrodat P2/P3/P4, atau 4 Foto Monolog Hlm. 12) */}
          {activeSlide.imageGrid && activeSlide.imageGrid.length > 0 && (
            <div
              className={`grid gap-3.5 ${
                activeSlide.imageGrid.length <= 4
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-5'
              }`}
            >
              {activeSlide.imageGrid.map((vocab) => {
                const audioText = vocab.captionArabic || vocab.arabic;
                const audioKey = `img-${vocab.arabic}`;
                const isPlayingThis = activeAudioKey === audioKey;
                const isPictureStory = Boolean(vocab.captionArabic);

                return (
                  <button
                    key={vocab.arabic}
                    type="button"
                    onClick={() => playSingleAudio(audioKey, audioText)}
                    className={`group p-3 rounded-2xl border transition-all text-left flex flex-col gap-2 cursor-pointer ${
                      isPlayingThis
                        ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                        : 'bg-[#FAF4E8] border-amber-300/70 hover:border-sky-600 hover:shadow-md'
                    }`}
                    title={`Putar pelafalan ${vocab.arabic}`}
                  >
                    <div
                      className={`w-full rounded-xl overflow-hidden bg-white border border-amber-200/70 ${
                        isPictureStory ? 'h-32' : 'h-24'
                      }`}
                    >
                      <img
                        src={vocab.imageUrl}
                        alt={vocab.meaning}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full group-hover:scale-105 transition-transform ${
                          isPictureStory ? 'object-cover' : 'object-contain'
                        }`}
                      />
                    </div>

                    <div className={`w-full space-y-1 ${isPictureStory ? 'text-right' : 'text-center'}`}>
                      <div className="flex items-center justify-between gap-1.5">
                        <Volume2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isPlayingThis ? 'text-sky-700' : 'text-slate-400 group-hover:text-sky-700'
                          }`}
                        />
                        <p
                          dir="rtl"
                          className="font-arabic text-lg font-bold text-slate-950 leading-tight flex-1 text-right"
                        >
                          {vocab.arabic}
                        </p>
                      </div>

                      {showTranslations && (
                        <p className="text-xs font-bold text-sky-900 leading-snug text-left">
                          {vocab.meaning}
                        </p>
                      )}

                      {vocab.captionArabic && (
                        <p
                          dir="rtl"
                          className="font-arabic text-sm font-semibold text-slate-900 leading-relaxed pt-1 border-t border-amber-200/80 text-right"
                        >
                          {vocab.captionArabic}
                        </p>
                      )}
                      {showTranslations && vocab.captionIndo && (
                        <p className="text-[11px] text-slate-600 font-medium leading-snug text-left">
                          {vocab.captionIndo}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 4. Full Passage Lines (Istima' Teks Penuh, Qira'ah 1-3, Anwa'ul Khabar, Shalih Hlm. 25) */}
          {activeSlide.passageLines && activeSlide.passageLines.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                  Naskah Lengkap ({activeSlide.passageLines.length} Bagian)
                </p>
                <button
                  type="button"
                  onClick={() => playPassageSequence(activeSlide.passageLines || [])}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeAudioKey?.startsWith('passage-')
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-sky-700 hover:bg-sky-800 text-white'
                  }`}
                >
                  {activeAudioKey?.startsWith('passage-') ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Hentikan Pembacaan Teks</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Putar Semua Baris Berurutan</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2.5">
                {activeSlide.passageLines.map((line, idx) => {
                  const lineKey = `passage-${idx}`;
                  const isPlayingLine = activeAudioKey === lineKey;

                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                        isPlayingLine
                          ? 'bg-sky-50 border-sky-500'
                          : 'bg-[#f8f7f2] border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex flex-col items-center gap-2 shrink-0 pt-1">
                          <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-900 font-extrabold text-xs flex items-center justify-center tabular-nums">
                            {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => playSingleAudio(lineKey, line.arabic)}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                              isPlayingLine
                                ? 'bg-rose-600 text-white'
                                : 'bg-white border border-slate-200 text-sky-700 hover:bg-sky-50'
                            }`}
                            title={`Putar kalimat ${idx + 1}`}
                          >
                            {isPlayingLine ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        <div className="flex-1 space-y-2 min-w-0">
                          <p
                            dir="rtl"
                            className="font-arabic text-2xl sm:text-[28px] font-bold text-slate-950 text-right leading-[2.1] select-text"
                          >
                            {line.arabic}
                          </p>
                          {showTranslations && (
                            <div className="pt-2 border-t border-slate-200/80 space-y-1">
                              {line.transliteration && (
                                <p className="text-xs sm:text-sm font-mono font-medium text-amber-900">
                                  {line.transliteration}
                                </p>
                              )}
                              <p className="text-sm sm:text-base font-semibold text-slate-700 leading-relaxed">
                                {line.indonesian}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. Dialogue Turns (Hiwar Lengkap Salim & Jamil P2) */}
          {activeSlide.dialogueTurns && activeSlide.dialogueTurns.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                  Naskah Percakapan Lengkap ({activeSlide.dialogueTurns.length} Giliran Bicara)
                </p>
                <button
                  type="button"
                  onClick={() => playPassageSequence(activeSlide.dialogueTurns || [])}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeAudioKey?.startsWith('passage-')
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-sky-700 hover:bg-sky-800 text-white'
                  }`}
                >
                  {activeAudioKey?.startsWith('passage-') ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Hentikan Dialog</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Putar Seluruh Dialog</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2.5">
                {activeSlide.dialogueTurns.map((turn, idx) => {
                  const turnKey = `passage-${idx}`;
                  const isPlayingTurn = activeAudioKey === turnKey;
                  const isFirstSpeaker = idx % 2 === 0;

                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isPlayingTurn
                          ? 'bg-amber-50 border-amber-500'
                          : isFirstSpeaker
                            ? 'bg-sky-50/70 border-sky-200'
                            : 'bg-[#FAF4E8] border-amber-200/80'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                              isFirstSpeaker
                                ? 'bg-sky-700 text-white'
                                : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            {turn.speaker} ({turn.arabicSpeaker})
                          </span>
                          <button
                            type="button"
                            onClick={() => playSingleAudio(turnKey, turn.arabic)}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              isPlayingTurn
                                ? 'bg-rose-600 text-white'
                                : 'bg-white border border-slate-200 text-sky-700 hover:bg-sky-50'
                            }`}
                            title={`Putar ucapan ${turn.speaker}`}
                          >
                            {isPlayingTurn ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        <p
                          dir="rtl"
                          className="font-arabic text-2xl sm:text-[26px] font-bold text-slate-950 text-right leading-relaxed flex-1 select-text"
                        >
                          {turn.arabic}
                        </p>
                      </div>

                      {showTranslations && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs sm:text-sm">
                          {turn.transliteration && (
                            <span className="font-mono text-amber-900 font-medium">
                              {turn.transliteration}
                            </span>
                          )}
                          <span className="font-semibold text-slate-700 sm:text-right">
                            {turn.meaning}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. Interactive Classroom Prompts (Kalimat Rumpang, Topik Diskusi, Benar/Salah, Kitabah) */}
          {promptsOnSlide.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                  Latihan Kelas Interaktif ({promptsOnSlide.length} Butir)
                </p>
                <button
                  type="button"
                  onClick={toggleAllPromptsOnSlide}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {areAllPromptsRevealed ? 'Sembunyikan Semua Kunci' : 'Tampilkan Semua Kunci Jawaban'}
                </button>
              </div>

              <div className="space-y-3">
                {promptsOnSlide.map((item, idx) => {
                  const key = `${activeSlide.id}-${idx}`;
                  const isRevealed = Boolean(revealedPrompts[key]);

                  return (
                    <div
                      key={key}
                      className="rounded-2xl bg-[#f8f7f2] border border-slate-200 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
                          {item.badge || `Latihan ${idx + 1}`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => playSingleAudio(`prompt-${idx}`, item.promptArabic)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-sky-50 text-sky-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Audio</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePromptReveal(key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              isRevealed
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-sky-700 text-white hover:bg-sky-800'
                            }`}
                          >
                            {isRevealed ? 'Sembunyikan Kunci' : 'Tampilkan Jawaban'}
                          </button>
                        </div>
                      </div>

                      <p
                        dir="rtl"
                        className="font-arabic text-xl sm:text-2xl font-bold text-slate-950 text-right leading-[2] select-text"
                      >
                        {item.promptArabic}
                      </p>

                      {item.promptIndo && showTranslations && (
                        <p className="text-sm font-medium text-slate-700">{item.promptIndo}</p>
                      )}

                      {isRevealed && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3.5 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Kunci / Model Jawaban:</span>
                          </div>
                          <p
                            dir="rtl"
                            className="font-arabic text-lg sm:text-xl font-bold text-emerald-950 text-right leading-relaxed select-text"
                          >
                            {item.answerArabic}
                          </p>
                          <p className="text-xs sm:text-sm font-semibold text-emerald-900">
                            {item.answerIndo}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. Official RPP Grading Rubric Table (Pertemuan 1 Slide 6) */}
          {activeSlide.rubricItems && activeSlide.rubricItems.length > 0 && (
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
              <div className="px-4 py-3 bg-sky-900 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <Award className="w-4 h-4 text-amber-300" />
                  <span>Rubrik Penilaian Resmi RPP Maharah Istima’</span>
                </div>
                <span className="text-xs font-extrabold text-amber-300 tabular-nums">
                  Skor Maksimal: {rubricTotal}
                </span>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-2.5 px-4 w-12">No</th>
                    <th className="py-2.5 px-4">Aspek Penilaian RPP</th>
                    <th className="py-2.5 px-4 text-right w-28">Bobot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {activeSlide.rubricItems.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-bold text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-800">{row.aspect}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-sky-800 tabular-nums">
                        {row.weight}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-amber-50 font-extrabold text-slate-950">
                    <td className="py-2.5 px-4" colSpan={2}>
                      Total Nilai Akhir RPP
                    </td>
                    <td className="py-2.5 px-4 text-right text-amber-900 tabular-nums">
                      {rubricTotal}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* 8. Key Bullet Points */}
          {activeSlide.bulletPoints && activeSlide.bulletPoints.length > 0 && (
            <ul className="space-y-2.5 pt-1">
              {activeSlide.bulletPoints.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm sm:text-base text-slate-800 font-medium leading-relaxed"
                >
                  <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-900 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}

          {/* 9. Optional Teacher Cue Note */}
          {showTeacherNote && activeSlide.teacherNote && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs sm:text-sm text-amber-950">
              <BookOpen className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold">Catatan Instruksi Guru: </span>
                <span>{activeSlide.teacherNote}</span>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Slide Navigation Footer */}
      <footer className="px-4 sm:px-6 py-3.5 border-t border-sky-800/60 bg-[#04101d]/95 flex flex-wrap items-center justify-between gap-4 shrink-0 sticky bottom-0 z-30">
        <button
          type="button"
          onClick={goPrev}
          disabled={slideIndex === 0}
          className="px-4 sm:px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Slide Sebelumnya</span>
        </button>

        {/* Slide Indicator Dots */}
        <div className="flex items-center gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                stopAllAudio();
                setSlideIndex(idx);
              }}
              aria-label={`Pilih slide ${idx + 1}: ${s.title}`}
              title={`Slide ${idx + 1}: ${s.title}`}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                idx === slideIndex ? 'w-8 bg-amber-400' : 'w-2.5 bg-sky-700 hover:bg-sky-500'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={slideIndex === slides.length - 1}
          className="px-4 sm:px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-35 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Slide Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
