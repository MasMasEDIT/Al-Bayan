import React, { useEffect, useRef, useState } from 'react';
import { MeetingCurriculum } from '../types';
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
} from 'lucide-react';

interface PresentationModalProps {
  meeting: MeetingCurriculum;
  initialSlideIndex?: number;
  onClose: () => void;
}

export const PresentationModal: React.FC<PresentationModalProps> = ({
  meeting,
  initialSlideIndex = 0,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [slideIndex, setSlideIndex] = useState<number>(initialSlideIndex);
  const [showTeacherNote, setShowTeacherNote] = useState<boolean>(true);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  const slides = meeting.slides;
  const activeSlide = slides[slideIndex] || slides[0];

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
      // Fullscreen API may be restricted inside sandboxed iframes; fixed inset-0 overlay remains active
      setIsNativeFullscreen(false);
    }
  };

  const handleExit = async () => {
    stopArabicAudio();
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  const goPrev = () => {
    stopArabicAudio();
    setIsPlayingAudio(false);
    setSlideIndex((prev) => Math.max(0, prev - 1));
  };

  const goNext = () => {
    stopArabicAudio();
    setIsPlayingAudio(false);
    setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
  };

  const handlePlaySlideAudio = async () => {
    const textToSpeak = activeSlide.arabic;
    if (!textToSpeak) return;
    if (isPlayingAudio) {
      stopArabicAudio();
      setIsPlayingAudio(false);
      return;
    }
    setIsPlayingAudio(true);
    try {
      await speakArabic(textToSpeak);
    } finally {
      setIsPlayingAudio(false);
    }
  };

  useEffect(() => {
    // Try entering browser fullscreen automatically on open (gracefully ignored if blocked by iframe)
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
        setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
        stopArabicAudio();
        setIsPlayingAudio(false);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSlideIndex((prev) => Math.max(0, prev - 1));
        stopArabicAudio();
        setIsPlayingAudio(false);
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        stopArabicAudio();
        onClose();
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      stopArabicAudio();
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [slides.length, onClose]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#07172b] text-white flex flex-col justify-between overflow-y-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Mode Presentasi ${meeting.title}`}
    >
      {/* Top Projector Control Bar */}
      <header className="px-6 py-4 border-b border-sky-800/60 bg-[#04101d]/90 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center shrink-0">
            <span className="font-arabic text-2xl leading-none">ب</span>
          </div>
          <div>
            <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              Mode Presentasi Proyektor · Pertemuan {meeting.meetingNumber}
            </p>
            <h2 className="font-display font-bold text-base sm:text-lg text-white">
              {meeting.maharahLabel} ({meeting.pagesRef})
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowTeacherNote((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
              showTeacherNote
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{showTeacherNote ? 'Sembunyikan Catatan Guru' : 'Tampilkan Catatan Guru'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            {isNativeFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Jendela Normal</span>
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
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <X className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Main High-Contrast Slide Canvas */}
      <main className="flex-1 flex items-center justify-center px-6 py-8 sm:px-12">
        <div className="w-full max-w-5xl bg-white text-slate-900 rounded-3xl shadow-2xl border border-amber-400/30 p-7 sm:p-10 space-y-7">
          {/* Slide Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-800">
              {activeSlide.stepLabel}
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-500 tabular-nums">
              Slide {slideIndex + 1} dari {slides.length}
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-slate-950 tracking-tight leading-tight">
              {activeSlide.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 font-medium">
              {activeSlide.subtitle}
            </p>
          </div>

          {/* Arabic Spotlight Box + Native Slow Audio */}
          {activeSlide.arabic && (
            <div className="rounded-2xl bg-[#f8f7f2] border border-amber-300/80 p-6 sm:p-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handlePlaySlideAudio}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors cursor-pointer self-start shrink-0 ${
                    isPlayingAudio
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-sky-700 hover:bg-sky-800 text-white'
                  }`}
                >
                  {isPlayingAudio ? (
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
                className="font-arabic text-3xl sm:text-5xl font-bold text-slate-950 text-right leading-[2.15] pt-2"
              >
                {activeSlide.arabic}
              </p>

              {(activeSlide.transliteration || activeSlide.meaning) && (
                <div className="pt-4 border-t border-amber-200/80 space-y-1.5">
                  {activeSlide.transliteration && (
                    <p className="text-sm sm:text-base font-mono font-semibold text-amber-900">
                      {activeSlide.transliteration}
                    </p>
                  )}
                  {activeSlide.meaning && (
                    <p className="text-base sm:text-lg font-bold text-slate-800">
                      {activeSlide.meaning}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Optional RPP Vocabulary Image Grid (Click any card to play audio) */}
          {activeSlide.imageGrid && activeSlide.imageGrid.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {activeSlide.imageGrid.map((vocab) => (
                <button
                  key={vocab.arabic}
                  type="button"
                  onClick={() => speakArabic(vocab.arabic, { speed: 'slow' })}
                  className="group p-2.5 rounded-2xl bg-[#FAF4E8] border border-amber-300/70 hover:border-sky-600 hover:shadow-md transition-all text-center flex flex-col items-center gap-1.5 cursor-pointer"
                  title={`Putar pelafalan ${vocab.arabic}`}
                >
                  <div className="w-full h-20 rounded-xl overflow-hidden bg-white border border-amber-200/70">
                    <img
                      src={vocab.imageUrl}
                      alt={vocab.meaning}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <p dir="rtl" className="font-arabic text-lg font-bold text-slate-950 leading-tight pt-0.5">
                    {vocab.arabic}
                  </p>
                  <p className="text-[11px] font-semibold text-sky-900 leading-tight">
                    {vocab.meaning}
                  </p>
                </button>
              ))}
            </div>
          )}

          {/* Key Bullet Points */}
          {activeSlide.bulletPoints.length > 0 && (
            <ul className="space-y-3 pt-1">
              {activeSlide.bulletPoints.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-base sm:text-lg text-slate-800 font-medium leading-relaxed"
                >
                  <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-900 font-extrabold text-sm flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Optional Teacher Cue Note */}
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
      <footer className="px-6 py-4 border-t border-sky-800/60 bg-[#04101d]/95 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={goPrev}
          disabled={slideIndex === 0}
          className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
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
                stopArabicAudio();
                setIsPlayingAudio(false);
                setSlideIndex(idx);
              }}
              aria-label={`Pilih slide ${idx + 1}`}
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
          className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-35 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm flex items-center gap-2 transition-colors cursor-pointer"
        >
          <span>Slide Berikutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
