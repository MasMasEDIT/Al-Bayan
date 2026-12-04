import React, { useState } from 'react';
import { motion } from 'motion/react';
import { QIRAAT_PASSAGES, MANASIK_STEPS } from '../data/learningData';
import { useAuth } from '../context/AuthContext';
import { speakArabic } from '../lib/audio';
import {
  BookOpenText,
  Volume2,
  Eye,
  EyeOff,
  Compass,
  MapPin,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookmarkPlus,
  BookmarkCheck,
  Award,
  RotateCcw,
  ChevronRight,
  Plane,
  Check,
} from 'lucide-react';

export const QiraahView: React.FC = () => {
  const { awardXP, recordLessonProgress, saveWordToFirestore, savedWords, progressList, markSessionActivity } = useAuth();
  const [activeMode, setActiveMode] = useState<'manasik' | 'bacaan'>('bacaan');

  // Manasik Adventure Map state
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [visitedSteps, setVisitedSteps] = useState<string[]>(['step-1']);
  const [manasikRewarded, setManasikRewarded] = useState<boolean>(false);

  // Qiraah Reading Studio state
  const [selectedPassageId, setSelectedPassageId] = useState<string>(QIRAAT_PASSAGES[0].id);
  const [showLatin, setShowLatin] = useState<boolean>(true);
  const [showIndo, setShowIndo] = useState<boolean>(true);
  const [activeExerciseTab, setActiveExerciseTab] = useState<'teks' | 'pemahaman' | 'benarsalah' | 'terjemah'>('teks');

  // Comprehension Quiz state per passage
  const [compAnswers, setCompAnswers] = useState<{ [qIdx: number]: number }>({});
  const [compSubmitted, setCompSubmitted] = useState<boolean>(false);

  // True/False Quiz state (PDF Hal 17)
  const [tfAnswers, setTfAnswers] = useState<{ [idx: number]: boolean }>({});
  const [tfSubmitted, setTfSubmitted] = useState<boolean>(false);

  // Page 18 Translation exercise state
  const [userTranslation, setUserTranslation] = useState<string>('');
  const [translationRevealed, setTranslationRevealed] = useState<boolean>(false);

  const currentPassage = QIRAAT_PASSAGES.find((p) => p.id === selectedPassageId) || QIRAAT_PASSAGES[0];
  const currentStep = MANASIK_STEPS[selectedStepIdx] || MANASIK_STEPS[0];
  const isPassageCompleted = progressList.some((p) => p.lessonId === currentPassage.id && p.completed);

  const handleSelectStep = async (idx: number) => {
    setSelectedStepIdx(idx);
    void markSessionActivity('p3', 's2');
    const stepId = MANASIK_STEPS[idx].id;
    if (!visitedSteps.includes(stepId)) {
      const updated = [...visitedSteps, stepId];
      setVisitedSteps(updated);
      if (updated.length === MANASIK_STEPS.length && !manasikRewarded) {
        setManasikRewarded(true);
        await awardXP(25);
        await recordLessonProgress({
          lessonId: 'manasik-adventure-complete',
          category: 'qiraah',
          score: 100,
          completed: true,
        });
      }
    }
  };

  const handleSelectPassage = (id: string) => {
    setSelectedPassageId(id);
    setActiveExerciseTab('teks');
    setCompAnswers({});
    setCompSubmitted(false);
    setTfAnswers({});
    setTfSubmitted(false);
    setUserTranslation('');
    setTranslationRevealed(false);
  };

  const isSavedSentence = (arabic: string) => savedWords.some((w) => w.arabic === arabic);

  const handleSaveSentence = async (s: { arabic: string; transliteration: string; indonesian: string }) => {
    await saveWordToFirestore({
      wordId: `qir-${currentPassage.id}-${Date.now()}`,
      arabic: s.arabic,
      transliteration: s.transliteration,
      meaning: s.indonesian,
      category: currentPassage.title,
    });
  };

  const handlePlayAllSentences = () => {
    void markSessionActivity('p3', 's2');
    const fullText = currentPassage.sentences.map((s) => s.arabic).join(' ');
    speakArabic(fullText);
  };

  const handleSubmitComprehension = async () => {
    void markSessionActivity('p3', 's2');
    setCompSubmitted(true);
    let correct = 0;
    currentPassage.comprehensionQuestions.forEach((q, idx) => {
      if (compAnswers[idx] === q.correctIndex) correct++;
    });
    const pct = Math.round((correct / currentPassage.comprehensionQuestions.length) * 100);
    if (pct >= 60) {
      await awardXP(25);
    }
    await recordLessonProgress({
      lessonId: currentPassage.id,
      category: 'qiraah',
      score: pct,
      completed: true,
    });
  };

  const handleSubmitTrueFalse = async () => {
    if (!currentPassage.trueFalseQuestions) return;
    void markSessionActivity('p3', 's2');
    setTfSubmitted(true);
    let correct = 0;
    currentPassage.trueFalseQuestions.forEach((tf, idx) => {
      if (tfAnswers[idx] === tf.isTrue) correct++;
    });
    if (correct >= 3) {
      await awardXP(20);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] p-6 sm:p-8 border border-amber-500/30 shadow-2xl shadow-sky-950/30 text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-semibold mb-3">
              <BookOpenText className="w-4 h-4 text-amber-400" />
              <span>Maharah Qira'ah & Peta Petualangan Manasik • Hlm. 13–18</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Studio Qira'ah & Petualangan Tanah Suci
            </h1>
            <p className="text-xs sm:text-sm text-sky-200/85 mt-1 max-w-2xl leading-relaxed">
              Baca nyaring naskah Arab berharakat, telusuri peta rute Manasik Haji & Umrah langkah demi langkah, dan taklukkan soal pemahaman serta koreksi Benar/Salah (صحيح / خطأ)!
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-950/70 rounded-2xl border border-sky-700/50 self-start md:self-auto">
            <button
              onClick={() => setActiveMode('bacaan')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeMode === 'bacaan'
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <BookOpenText className="w-3.5 h-3.5 text-amber-300" />
              <span>Teks Bacaan & Latihan</span>
            </button>
            <button
              onClick={() => setActiveMode('manasik')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeMode === 'manasik'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-md'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Peta Manasik ({visitedSteps.length}/{MANASIK_STEPS.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MODE 1: PETA PETUALANGAN MANASIK INTERAKTIF */}
      {/* ========================================================= */}
      {activeMode === 'manasik' && (
        <div className="space-y-6">
          {/* Interactive Stepper Route */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Plane className="w-5 h-5 text-sky-600" />
                  <span>Ekspedisi Interaktif Manasik Haji & Umrah</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Klik setiap stasiun ibadah dari Miqat hingga Madinah (buka semua 6 stasiun untuk klaim +25 XP!).
                </p>
              </div>
              <span className="text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-full tabular-nums">
                {visitedSteps.length} / {MANASIK_STEPS.length} Stasiun Dijelajahi
              </span>
            </div>

            {/* Station Selector Timeline */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {MANASIK_STEPS.map((st, idx) => {
                const isSelected = idx === selectedStepIdx;
                const isVisited = visitedSteps.includes(st.id);

                return (
                  <button
                    key={st.id}
                    onClick={() => handleSelectStep(idx)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#071a2e] to-[#0c2a4a] text-white border-amber-400 shadow-lg'
                        : isVisited
                        ? 'bg-sky-50/70 border-sky-200 text-slate-800 hover:border-sky-400'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                      <span className={isSelected ? 'text-amber-300' : 'text-sky-700'}>
                        Tahap {st.stepNumber}
                      </span>
                      {isVisited && <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-400' : 'text-sky-600'}`} />}
                    </div>
                    <p className="font-bold text-xs leading-snug line-clamp-2">{st.title}</p>
                    <p className={`text-[10px] mt-1 ${isSelected ? 'text-sky-200' : 'text-slate-400'}`}>
                      {st.location}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Station Card */}
            <motion.div
              key={currentStep.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] text-white p-6 sm:p-8 border border-amber-500/30 shadow-xl space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-extrabold text-xs">
                    Tahap {currentStep.stepNumber}
                  </span>
                  <span className="text-xs text-sky-200 flex items-center gap-1 font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    {currentStep.location}
                  </span>
                </div>

                <button
                  onClick={() => {
                    speakArabic(currentStep.arabicPhrase);
                    void markSessionActivity('p3', 's2');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Dengarkan Bacaan Arab</span>
                </button>
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">{currentStep.title}</h3>
                <p className="font-arabic text-xl text-amber-300 font-bold mt-1">{currentStep.arabicTitle}</p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/60 border border-sky-700/40 space-y-2">
                <p className="font-arabic text-2xl sm:text-3xl font-bold text-amber-200 text-right leading-loose" dir="rtl">
                  {currentStep.arabicPhrase}
                </p>
                <p className="text-xs text-sky-300 font-mono italic">"{currentStep.transliteration}"</p>
                <p className="text-xs sm:text-sm text-white font-semibold">{currentStep.meaning}</p>
              </div>

              <div className="p-4 rounded-2xl bg-sky-900/40 border border-sky-500/30 text-xs text-sky-100 leading-relaxed flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-300">Wawasan Buku Ajar: </span>
                  {currentStep.funFact}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => handleSelectStep((selectedStepIdx - 1 + MANASIK_STEPS.length) % MANASIK_STEPS.length)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Tahap Sebelumnya
                </button>
                <button
                  onClick={() => handleSelectStep((selectedStepIdx + 1) % MANASIK_STEPS.length)}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <span>Tahap Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODE 2: STUDIO BACAAN & LATIHAN BUKU AJAR */}
      {/* ========================================================= */}
      {activeMode === 'bacaan' && (
        <div className="space-y-5">
          {/* Passage Picker */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {QIRAAT_PASSAGES.map((p, idx) => {
              const isSelected = p.id === currentPassage.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectPassage(p.id)}
                  className={`px-4 py-2.5 rounded-2xl text-xs whitespace-nowrap transition-all cursor-pointer border font-semibold ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 border-amber-400 font-extrabold shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                  }`}
                >
                  Teks {idx + 1}: {p.title}
                </button>
              );
            })}
          </div>

          {/* Main Passage Card */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Title & Controls */}
            <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-sky-50/60 via-white to-amber-50/40">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-md">
                    {currentPassage.maharah}
                  </span>
                  {isPassageCompleted && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tuntas
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-3 mt-1.5">
                  <h2 className="text-xl font-extrabold text-slate-900">{currentPassage.title}</h2>
                  <span className="font-arabic text-2xl font-bold text-amber-800">{currentPassage.arabicTitle}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{currentPassage.subtitle}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowLatin(!showLatin)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-1.5"
                >
                  {showLatin ? <Eye className="w-3.5 h-3.5 text-sky-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                  <span>Latin</span>
                </button>
                <button
                  onClick={() => setShowIndo(!showIndo)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-1.5"
                >
                  {showIndo ? <Eye className="w-3.5 h-3.5 text-sky-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                  <span>Arti</span>
                </button>
                <button
                  onClick={handlePlayAllSentences}
                  className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Bacakan Penuh</span>
                </button>
              </div>
            </div>

            {/* Sub-Tabs inside Reading Studio */}
            <div className="flex gap-2 px-6 pt-3 bg-slate-50 border-b border-slate-200 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setActiveExerciseTab('teks')}
                className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  activeExerciseTab === 'teks'
                    ? 'bg-white text-sky-800 border-t-2 border-sky-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Naskah Berharakat ({currentPassage.sentences.length} Kalimat)
              </button>
              <button
                onClick={() => setActiveExerciseTab('pemahaman')}
                className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  activeExerciseTab === 'pemahaman'
                    ? 'bg-white text-sky-800 border-t-2 border-sky-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Latihan Pemahaman ({currentPassage.comprehensionQuestions.length} Soal)
              </button>
              {currentPassage.trueFalseQuestions && currentPassage.trueFalseQuestions.length > 0 && (
                <button
                  onClick={() => setActiveExerciseTab('benarsalah')}
                  className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    activeExerciseTab === 'benarsalah'
                      ? 'bg-white text-sky-800 border-t-2 border-sky-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Benar / Salah · صَحِيْحٌ / خَطَأٌ (Hlm. 17)
                </button>
              )}
              {currentPassage.translationModelIndo && (
                <button
                  onClick={() => setActiveExerciseTab('terjemah')}
                  className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    activeExerciseTab === 'terjemah'
                      ? 'bg-white text-sky-800 border-t-2 border-sky-600'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Latihan Terjemah · التَّرْجَمَةُ (Hlm. 18)
                </button>
              )}
            </div>

            <div className="p-6">
              {/* TAB A: SENTENCE-BY-SENTENCE READER */}
              {activeExerciseTab === 'teks' && (
                <div className="space-y-3.5">
                  {currentPassage.sentences.map((s, idx) => {
                    const isSaved = isSavedSentence(s.arabic);
                    return (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-slate-50/80 hover:bg-sky-50/50 border border-slate-200/80 transition-colors space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold flex items-center justify-center tabular-nums">
                              {idx + 1}
                            </span>
                            <button
                              onClick={() => {
                                speakArabic(s.arabic);
                                void markSessionActivity('p3', 's2');
                              }}
                              className="p-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                              title="Dengarkan Kalimat"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleSaveSentence(s)}
                              disabled={isSaved}
                              className={`p-1.5 rounded-lg border cursor-pointer ${
                                isSaved
                                  ? 'bg-sky-100 border-sky-200 text-sky-700'
                                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                              title={isSaved ? 'Tersimpan di Kamus Saya' : 'Simpan ke Kamus Saya'}
                            >
                              {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                            </button>
                          </div>

                          <p className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 text-right leading-loose" dir="rtl">
                            {s.arabic}
                          </p>
                        </div>

                        {(showLatin || showIndo) && (
                          <div className="pl-8 space-y-0.5">
                            {showLatin && <p className="text-xs text-slate-500 italic font-mono">"{s.transliteration}"</p>}
                            {showIndo && <p className="text-xs sm:text-sm font-semibold text-slate-700">{s.indonesian}</p>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB B: COMPREHENSION QUIZ */}
              {activeExerciseTab === 'pemahaman' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-600 font-medium">
                      Jawablah pertanyaan pemahaman sesuai isi bacaan di atas untuk meraih +25 XP!
                    </p>
                    {compSubmitted && (
                      <button
                        onClick={() => {
                          setCompAnswers({});
                          setCompSubmitted(false);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Ulangi</span>
                      </button>
                    )}
                  </div>

                  {currentPassage.comprehensionQuestions.map((q, qIdx) => {
                    const chosen = compAnswers[qIdx];
                    const isRight = chosen === q.correctIndex;
                    return (
                      <div key={qIdx} className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {qIdx + 1}. {q.questionIndo}
                          </p>
                          <button
                            onClick={() => speakArabic(q.questionArabic)}
                            className="p-1.5 rounded-lg bg-sky-100 text-sky-800 hover:bg-sky-200 cursor-pointer shrink-0"
                            title="Dengarkan Pertanyaan Arab"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="font-arabic text-xl font-bold text-sky-950 text-right" dir="rtl">
                          {q.questionArabic}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            let optStyle = 'bg-white border-slate-200 text-slate-800 hover:border-sky-400';
                            if (compSubmitted) {
                              if (optIdx === q.correctIndex) optStyle = 'bg-sky-100 border-sky-500 text-sky-950 font-bold';
                              else if (chosen === optIdx) optStyle = 'bg-rose-100 border-rose-400 text-rose-900';
                            } else if (chosen === optIdx) {
                              optStyle = 'bg-sky-700 text-white border-sky-700 font-bold';
                            }
                            return (
                              <button
                                key={optIdx}
                                disabled={compSubmitted}
                                onClick={() => setCompAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                                className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${optStyle}`}
                              >
                                <span>{opt}</span>
                                {compSubmitted && optIdx === q.correctIndex && <Check className="w-4 h-4 text-sky-700 shrink-0" />}
                                {compSubmitted && chosen === optIdx && !isRight && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>

                        {compSubmitted && (
                          <div className={`p-3 rounded-xl text-xs border ${isRight ? 'bg-sky-50 border-sky-200 text-sky-950' : 'bg-rose-50 border-rose-200 text-rose-950'}`}>
                            <span className="font-bold">{isRight ? 'Mumtaz! ' : 'Perhatikan Teks: '}</span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {!compSubmitted && (
                    <button
                      onClick={handleSubmitComprehension}
                      disabled={Object.keys(compAnswers).length < currentPassage.comprehensionQuestions.length}
                      className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold text-xs shadow-md cursor-pointer"
                    >
                      Periksa Jawaban Pemahaman (+25 XP)
                    </button>
                  )}
                </div>
              )}

              {/* TAB C: BENAR / SALAH + KOREKSI (PDF HALAMAN 17) */}
              {activeExerciseTab === 'benarsalah' && currentPassage.trueFalseQuestions && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-amber-950">
                        Latihan Halaman 17: Tentukan Benar (صَحِيْحٌ) atau Salah (خَطَأٌ)
                      </h3>
                      <p className="text-xs text-amber-900">
                        Jika pernyataan salah, sistem akan menampilkan kalimat koreksi resminya setelah diperiksa!
                      </p>
                    </div>
                    {tfSubmitted && (
                      <button
                        onClick={() => {
                          setTfAnswers({});
                          setTfSubmitted(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-900 cursor-pointer self-start sm:self-auto"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {currentPassage.trueFalseQuestions.map((tf, idx) => {
                    const userVal = tfAnswers[idx];
                    const isCorrect = userVal === tf.isTrue;
                    return (
                      <div key={idx} className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-xs font-bold text-sky-800">Pernyataan {idx + 1}</span>
                          <button
                            onClick={() => speakArabic(tf.statementArabic)}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-sky-700 cursor-pointer"
                            title="Dengarkan"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="font-arabic text-xl font-bold text-slate-900 text-right leading-loose" dir="rtl">
                          {tf.statementArabic}
                        </p>
                        <p className="text-xs text-slate-600 font-medium">{tf.statementIndo}</p>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            disabled={tfSubmitted}
                            onClick={() => setTfAnswers((prev) => ({ ...prev, [idx]: true }))}
                            className={`py-2.5 px-3 rounded-xl border font-bold text-xs cursor-pointer transition-all ${
                              tfSubmitted
                                ? tf.isTrue
                                  ? 'bg-sky-100 border-sky-500 text-sky-950'
                                  : userVal === true
                                  ? 'bg-rose-100 border-rose-400 text-rose-900'
                                  : 'bg-white border-slate-200 text-slate-400'
                                : userVal === true
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-sky-400'
                            }`}
                          >
                            صَحِيْحٌ (Benar)
                          </button>

                          <button
                            disabled={tfSubmitted}
                            onClick={() => setTfAnswers((prev) => ({ ...prev, [idx]: false }))}
                            className={`py-2.5 px-3 rounded-xl border font-bold text-xs cursor-pointer transition-all ${
                              tfSubmitted
                                ? !tf.isTrue
                                  ? 'bg-sky-100 border-sky-500 text-sky-950'
                                  : userVal === false
                                  ? 'bg-rose-100 border-rose-400 text-rose-900'
                                  : 'bg-white border-slate-200 text-slate-400'
                                : userVal === false
                                ? 'bg-amber-500 text-slate-950 border-amber-500'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400'
                            }`}
                          >
                            خَطَأٌ (Salah)
                          </button>
                        </div>

                        {tfSubmitted && (
                          <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${isCorrect ? 'bg-sky-50 border-sky-300 text-sky-950' : 'bg-rose-50 border-rose-300 text-rose-950'}`}>
                            <div className="flex items-center gap-1.5 font-bold">
                              {isCorrect ? <CheckCircle2 className="w-4 h-4 text-sky-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                              <span>{isCorrect ? 'Tepat!' : 'Belum Tepat'} — Koreksi Teks:</span>
                            </div>
                            <p className="font-arabic text-lg font-bold text-right text-slate-900" dir="rtl">
                              {tf.correctionArabic}
                            </p>
                            <p>{tf.correctionIndo}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {!tfSubmitted && (
                    <button
                      onClick={handleSubmitTrueFalse}
                      disabled={Object.keys(tfAnswers).length < currentPassage.trueFalseQuestions.length}
                      className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold text-xs shadow-md cursor-pointer"
                    >
                      Periksa &amp; Tampilkan Koreksi (صَحِيْحٌ / خَطَأٌ) (+20 XP)
                    </button>
                  )}
                </div>
              )}

              {/* TAB D: LATIHAN TERJEMAH HALAMAN 18 */}
              {activeExerciseTab === 'terjemah' && currentPassage.translationModelIndo && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <p className="font-arabic text-xl font-bold text-amber-950 text-right" dir="rtl">
                      {currentPassage.translationPromptArabic || 'تَرْجِمْ هٰذِهِ الْفِقْرَةَ إِلَى اللُّغَةِ الْإِنْدُوْنِيْسِيَّةِ!'}
                    </p>
                    <p className="text-xs text-amber-900 font-semibold">
                      Tugas Halaman 18: Terjemahkan paragraf manasik Haji Zahrah di bawah ini ke dalam Bahasa Indonesia, lalu bandingkan dengan kunci terjemahan buku ajar.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-sky-800 uppercase">Naskah Arab Asli</span>
                      <button
                        type="button"
                        onClick={handlePlayAllSentences}
                        className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengar Teks</span>
                      </button>
                    </div>
                    <p className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 text-right leading-loose" dir="rtl">
                      {currentPassage.sentences.map((s) => s.arabic).join(' ')}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Tulis Terjemahanmu di Sini:
                    </label>
                    <textarea
                      rows={4}
                      value={userTranslation}
                      onChange={(e) => setUserTranslation(e.target.value)}
                      placeholder="Contoh: Zahrah memakai baju ihram di Miqat dan berniat haji di sana..."
                      className="w-full rounded-2xl border border-slate-300 p-3.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!userTranslation.trim() || translationRevealed}
                      onClick={() => {
                        setTranslationRevealed(true);
                        void markSessionActivity('p3', 's2');
                        void awardXP(15);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                    >
                      Bandingkan dengan Kunci Terjemahan (+15 XP)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTranslationRevealed(true);
                        void markSessionActivity('p3', 's2');
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                    >
                      Lihat Kunci Terjemahan
                    </button>
                  </div>

                  {translationRevealed && (
                    <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span>Terjemahan Rujukan Buku Ajar (Halaman 18):</span>
                      </div>
                      <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed font-medium">
                        {currentPassage.translationModelIndo}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="text-center text-xs text-slate-400 pt-2">
        Al-Bayan • Buku Ajar الحَجُّ وَالْعُمْرَةُ (Semester Gasal / XII MA) • Karya Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil
      </div>
    </div>
  );
};
