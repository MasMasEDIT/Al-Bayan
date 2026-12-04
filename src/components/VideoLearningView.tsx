import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { VIDEO_LESSONS_DATA, BOOK_METADATA } from '../data/learningData';
import { VideoLessonItem, PertemuanId } from '../types';
import { speakArabic, stopArabicAudio } from '../lib/audio';
import {
  Play,
  Pause,
  RotateCcw,
  Clock,
  Sparkles,
  Volume2,
  CheckCircle2,
  XCircle,
  BookOpen,
  Award,
  BookmarkPlus,
  BookmarkCheck,
  Film,
  SkipForward,
  SkipBack,
  QrCode,
  Headphones,
  Check,
} from 'lucide-react';

// Custom Animated SVG Stage for each Buku Ajar episode
const AnimatedSceneCanvas: React.FC<{
  theme: VideoLessonItem['sceneTheme'];
  stepIdx: number;
  isPlaying: boolean;
}> = ({ theme, stepIdx, isPlaying }) => {
  return (
    <div className="relative w-full h-full bg-gradient-to-br from-[#051224] via-[#0a2547] to-[#061830] overflow-hidden flex flex-col justify-between p-5 sm:p-8 select-none">
      {/* Ambient twinkling stars */}
      <div className="absolute inset-0 pointer-events-none opacity-40">
        <div className="absolute top-6 left-12 w-1.5 h-1.5 rounded-full bg-amber-300" />
        <div className="absolute top-14 right-20 w-2 h-2 rounded-full bg-sky-300" />
        <div className="absolute top-10 left-1/2 w-1 h-1 rounded-full bg-white" />
        <div className="absolute bottom-24 left-1/4 w-1.5 h-1.5 rounded-full bg-amber-200" />
      </div>

      {/* Scene Artwork */}
      <div className="relative z-10 flex-1 flex items-center justify-center">
        {theme === 'flight-umrah' && (
          <div className="w-full max-w-lg flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between text-[11px] font-bold text-sky-200 px-2">
              <span className="px-2.5 py-1 rounded-lg bg-sky-900/80 border border-sky-500/30">Juanda (SUB)</span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300">Miqat</span>
              <span className="px-2.5 py-1 rounded-lg bg-sky-900/80 border border-sky-500/30">Makkah & Madinah</span>
            </div>
            <div className="relative w-full h-24 flex items-center">
              <div className="w-full h-0.5 border-t-2 border-dashed border-sky-400/40" />
              <motion.div
                animate={{ x: stepIdx === 0 ? '5%' : stepIdx === 1 ? '38%' : stepIdx === 2 ? '65%' : '88%' }}
                transition={{ duration: 0.7, ease: 'easeInOut' }}
                className="absolute left-0 -translate-x-1/2"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current">
                    <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
                  </svg>
                </div>
              </motion.div>
            </div>
          </div>
        )}

        {theme === 'salim-jamil' && (
          <div className="w-full max-w-md flex items-center justify-around gap-4">
            <motion.div
              animate={{ y: stepIdx % 2 === 0 && isPlaying ? -6 : 0 }}
              className="flex flex-col items-center gap-2"
            >
              <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-3xl flex items-center justify-center font-arabic text-3xl font-bold border-2 transition-all ${
                stepIdx % 2 === 0
                  ? 'bg-sky-500 text-white border-amber-300 shadow-lg shadow-sky-500/30 scale-105'
                  : 'bg-sky-900/60 text-sky-300 border-sky-700/50'
              }`}>
                س
              </div>
              <span className="text-xs font-bold text-sky-200">Salim (سَلِيْم)</span>
            </motion.div>

            {/* Ka'bah miniature emblem */}
            <div className="flex flex-col items-center">
              <div className="w-14 h-16 rounded-lg bg-slate-950 border-2 border-amber-400 relative overflow-hidden shadow-xl">
                <div className="absolute top-3 inset-x-0 h-2.5 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500" />
              </div>
              <span className="text-[10px] text-amber-300 font-semibold mt-1.5">Baitullah</span>
            </div>

            <motion.div
              animate={{ y: stepIdx % 2 === 1 && isPlaying ? -6 : 0 }}
              className="flex flex-col items-center gap-2"
            >
              <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-3xl flex items-center justify-center font-arabic text-3xl font-bold border-2 transition-all ${
                stepIdx % 2 === 1
                  ? 'bg-amber-400 text-slate-950 border-white shadow-lg shadow-amber-500/30 scale-105'
                  : 'bg-slate-800/80 text-amber-200 border-amber-500/30'
              }`}>
                ج
              </div>
              <span className="text-xs font-bold text-amber-300">Jamil (جَمِيْل)</span>
            </motion.div>
          </div>
        )}

        {theme === 'manasik-haji' && (
          <div className="w-full max-w-lg grid grid-cols-4 gap-2.5 text-center">
            {[
              { label: 'Miqat', arab: 'الْمِيْقَات' },
              { label: 'Ka\'bah & Sa\'i', arab: 'الْكَعْبَة' },
              { label: 'Arafah', arab: 'عَرَفَة' },
              { label: 'Muzdalifah & Mina', arab: 'مِنَى' },
            ].map((node, i) => (
              <motion.div
                key={node.label}
                animate={{ scale: stepIdx === i ? 1.06 : 0.96 }}
                className={`p-3 rounded-2xl border transition-all ${
                  stepIdx === i
                    ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-sky-950/70 text-sky-200 border-sky-700/40'
                }`}
              >
                <div className="font-arabic text-lg font-bold">{node.arab}</div>
                <div className="text-[10px] font-bold mt-1">{node.label}</div>
              </motion.div>
            ))}
          </div>
        )}

        {theme === 'shalih-qawaid' && (
          <div className="w-full max-w-lg p-4 rounded-2xl bg-slate-950/70 border border-sky-500/30 text-center space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Papan Rumus Anwa'ul Khabar
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 dir-rtl" dir="rtl">
              <span className="px-3 py-1 rounded-xl bg-sky-600 text-white font-bold text-xs">
                الْمُبْتَدَأُ
              </span>
              <span className="text-amber-300 font-bold">+</span>
              <span className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs">
                {stepIdx === 0
                  ? 'خَبَرٌ مُفْرَدٌ (مَسْرُوْرُوْنَ)'
                  : stepIdx === 1
                  ? 'خَبَرٌ جُمْلَةٌ (دُرُوْسُهُ كَثِيْرَةٌ)'
                  : stepIdx === 2
                  ? 'شِبْهُ جُمْلَةٍ (حَوْلَ الْمَائِدَةِ)'
                  : 'تَرْتِيْبُ الْفِقْرَةِ (صَالِحٌ)'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Synchronized Subtitle Box */}
      <AnimatePresence mode="wait">
        <motion.div
          key={stepIdx}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="relative z-10 mt-3 p-4 rounded-2xl bg-slate-950/85 border border-amber-400/30 backdrop-blur-md space-y-1.5"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-amber-300">
              Adegan {stepIdx + 1} · {theme === 'salim-jamil' ? 'Dialog Salim & Jamil' : 'Narasi Animasi'}
            </span>
            <span className="text-sky-300 font-mono tabular-nums">Audio Arab Aktif</span>
          </div>
          <p className="font-arabic text-xl sm:text-2xl font-bold text-amber-200 text-right leading-relaxed" dir="rtl">
            {/* Subtitles injected below via parent */}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

const SCENE_TO_MEETING: Record<VideoLessonItem['sceneTheme'], PertemuanId> = {
  'flight-umrah': 'p1',
  'salim-jamil': 'p2',
  'manasik-haji': 'p3',
  'shalih-qawaid': 'p4',
};

export const VideoLearningView: React.FC = () => {
  const { awardXP, saveWordToFirestore, savedWords, markSessionActivity } = useAuth();
  const [selectedVideo, setSelectedVideo] = useState<VideoLessonItem>(VIDEO_LESSONS_DATA[0]);
  const [currentSceneIdx, setCurrentSceneIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null);
  const [quizPassed, setQuizPassed] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'transcript' | 'keypoints' | 'quiz'>('transcript');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Page 6 Listening Note State & Page 7 Cloze Istima' Exercise
  const [p6Note, setP6Note] = useState<string>(() => localStorage.getItem('albayan_p6_listening_note') || '');
  const [p6SavedBanner, setP6SavedBanner] = useState<boolean>(false);
  const [p7Selected, setP7Selected] = useState<Record<number, number>>({});
  const [p7Checked, setP7Checked] = useState<boolean>(false);

  const page7ClozeItems = [
    {
      fullArabic: 'فِيْ يَوْمِ الْخَمِيْسِ الْمَاضِيْ سَافَرْتُ مَعَ أُسْرَتِيْ إِلَى مَكَّةَ الْمُكَرَّمَةِ',
      maskedArabic: 'فِيْ يَوْمِ ________ الْمَاضِيْ سَافَرْتُ مَعَ أُسْرَتِيْ إِلَى مَكَّةَ الْمُكَرَّمَةِ',
      options: ['الْخَمِيْسِ', 'الْجُمُعَةِ', 'الْأَحَدِ'],
      correctIdx: 0,
      meaning: 'Pada hari Kamis lalu saya bepergian bersama keluargaku ke Makkah Al-Mukarramah.',
    },
    {
      fullArabic: 'رَكِبْنَا الطَّائِرَةَ مِنْ مَطَارِ جُوَانْدَا إِلَى مَطَارِ جُدَّةَ لِمُدَّةِ إِحْدَى عَشْرَةَ سَاعَةً تَقْرِيْبًا',
      maskedArabic: 'رَكِبْنَا الطَّائِرَةَ مِنْ مَطَارِ جُوَانْدَا إِلَى مَطَارِ جُدَّةَ لِمُدَّةِ ________ سَاعَةً تَقْرِيْبًا',
      options: ['سَبْعَ', 'إِحْدَى عَشْرَةَ', 'خَمْسَ'],
      correctIdx: 1,
      meaning: 'Kami naik pesawat dari Bandara Juanda ke Bandara Jeddah selama kurang lebih 11 jam.',
    },
    {
      fullArabic: 'وَكَذٰلِكَ زُرْنَا حَدِيْقَةَ التَّمْرِ بَعْدَ صَلَاةِ الْعَصْرِ فِيْ مَسْجِدِ قُبَاءٍ',
      maskedArabic: 'وَكَذٰلِكَ زُرْنَا ________ بَعْدَ صَلَاةِ الْعَصْرِ فِيْ مَسْجِدِ قُبَاءٍ',
      options: ['حَدِيْقَةَ الْبُرْتُقَالِ', 'حَدِيْقَةَ التَّمْرِ', 'مَطَارَ جُدَّةَ'],
      correctIdx: 1,
      meaning: 'Serta kami mengunjungi kebun kurma setelah shalat Ashar di Masjid Quba.',
    },
  ];

  const handleSaveP6Note = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!p6Note.trim()) return;
    localStorage.setItem('albayan_p6_listening_note', p6Note.trim());
    setP6SavedBanner(true);
    void markSessionActivity('p1', 's3');
    await awardXP(15);
  };

  const handlePronounce = (text: string) => {
    speakArabic(text, { speed: 'slow' });
  };

  // Auto-advance animated scenes when playing
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (isPlaying) {
      const currentLine = selectedVideo.transcript[currentSceneIdx];
      if (currentLine) {
        handlePronounce(currentLine.arabic);
      }

      timerRef.current = setInterval(() => {
        setCurrentSceneIdx((prev) => {
          const next = prev + 1;
          if (next >= selectedVideo.transcript.length) {
            setIsPlaying(false);
            return 0;
          }
          const nextLine = selectedVideo.transcript[next];
          if (nextLine) handlePronounce(nextLine.arabic);
          return next;
        });
      }, 6800);
    } else {
      stopArabicAudio();
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopArabicAudio();
    };
  }, [isPlaying, selectedVideo]);

  const handleSelectVideo = (item: VideoLessonItem) => {
    stopArabicAudio();
    setIsPlaying(false);
    setCurrentSceneIdx(0);
    setSelectedVideo(item);
    setQuizAnswered(null);
    setQuizPassed(false);
  };

  const handleJumpScene = (idx: number) => {
    setCurrentSceneIdx(idx);
    void markSessionActivity(SCENE_TO_MEETING[selectedVideo.sceneTheme], 's3');
    const line = selectedVideo.transcript[idx];
    if (line) handlePronounce(line.arabic);
  };

  const handleAnswerQuiz = (optionIdx: number) => {
    setQuizAnswered(optionIdx);
    void markSessionActivity(SCENE_TO_MEETING[selectedVideo.sceneTheme], 's3');
    if (selectedVideo.checkpointQuiz && optionIdx === selectedVideo.checkpointQuiz.answerIndex) {
      setQuizPassed(true);
      awardXP(20);
    } else {
      setQuizPassed(false);
    }
  };

  const isLineSaved = (arabic: string) => {
    return savedWords.some((sw) => sw.arabic === arabic);
  };

  const handleSaveTranscriptLine = async (line: { arabic: string; transliteration: string; indonesian: string }) => {
    await saveWordToFirestore({
      wordId: `vid-${selectedVideo.id}-${Date.now()}`,
      arabic: line.arabic,
      transliteration: line.transliteration,
      meaning: line.indonesian,
      category: selectedVideo.maharah,
    });
  };

  const activeTranscript = selectedVideo.transcript[currentSceneIdx] || selectedVideo.transcript[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] p-6 sm:p-8 border border-amber-500/30 shadow-2xl shadow-sky-950/40 text-white">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-semibold mb-3">
              <Film className="w-4 h-4 text-amber-400" />
              <span>Teater Animasi Interaktif Buku Ajar الحج والعمرة</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
              Studio Animasi Pembelajaran 4 Maharah
            </h1>
            <p className="text-sm text-sky-200/80 mt-1 max-w-2xl">
              Putar animasi cerita interaktif dengan narasi suara Arab otomatis, klik setiap adegan untuk menyimak harakat, dan taklukkan kuis pemahaman berhadiah +20 XP!
            </p>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-amber-950/70 border border-amber-500/40 text-xs text-amber-300 font-semibold shadow-xs">
            Pengembang: <span className="font-extrabold text-white">Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Animated Theater Player + Episode Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Main Player & Transcript Studio */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-amber-500/20 shadow-xl overflow-hidden">
            {/* Interactive Animated Theater Stage */}
            <div className="relative min-h-[340px] sm:min-h-[380px] w-full bg-slate-950 border-b border-amber-500/20 flex flex-col">
              <div className="flex-1">
                <AnimatedSceneCanvas
                  theme={selectedVideo.sceneTheme}
                  stepIdx={currentSceneIdx}
                  isPlaying={isPlaying}
                />
              </div>

              {/* Synchronized Arabic & Indo Subtitle Overlay Bar */}
              {activeTranscript && (
                <div className="bg-[#040f1e] border-t border-sky-800/60 px-5 sm:px-7 py-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-amber-300">
                      {activeTranscript.speaker || `Bait ${currentSceneIdx + 1}`}
                    </span>
                    <span className="text-sky-300 font-mono tabular-nums">
                      Adegan {currentSceneIdx + 1} / {selectedVideo.transcript.length}
                    </span>
                  </div>
                  <p className="font-arabic text-xl sm:text-2xl font-bold text-white text-right leading-relaxed" dir="rtl">
                    {activeTranscript.arabic}
                  </p>
                  <p className="text-xs text-sky-200/80 font-mono italic">"{activeTranscript.transliteration}"</p>
                  <p className="text-xs sm:text-sm font-semibold text-amber-100">{activeTranscript.indonesian}</p>
                </div>
              )}

              {/* Theater Playback Controls */}
              <div className="bg-slate-950 px-5 py-3 border-t border-sky-900/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleJumpScene(Math.max(0, currentSceneIdx - 1))}
                    disabled={currentSceneIdx === 0}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-200 disabled:opacity-40 cursor-pointer"
                    title="Adegan Sebelumnya"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => {
                      const nextPlay = !isPlaying;
                      setIsPlaying(nextPlay);
                      if (nextPlay) {
                        void markSessionActivity(SCENE_TO_MEETING[selectedVideo.sceneTheme], 's3');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 cursor-pointer shadow-md"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                    <span>{isPlaying ? 'Jeda Animasi' : 'Putar Teater + Suara'}</span>
                  </button>

                  <button
                    onClick={() => handleJumpScene((currentSceneIdx + 1) % selectedVideo.transcript.length)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-200 cursor-pointer"
                    title="Adegan Berikutnya"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentSceneIdx(0);
                    }}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    title="Ulang dari Awal"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress dots */}
                <div className="flex items-center gap-1.5">
                  {selectedVideo.transcript.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleJumpScene(idx)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === currentSceneIdx ? 'w-7 bg-amber-400' : 'w-2.5 bg-sky-800 hover:bg-sky-600'
                      }`}
                      title={`Adegan ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Video Details Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-b from-white to-slate-50/50">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-sky-800 bg-sky-100 px-3 py-1 rounded-full">
                  {selectedVideo.maharah}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold bg-slate-100 px-3 py-1 rounded-full">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedVideo.duration}</span>
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mt-2">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {selectedVideo.title}
                </h2>
                <span className="font-arabic text-xl font-bold text-amber-700">
                  {selectedVideo.arabicTitle}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                {selectedVideo.description}
              </p>
            </div>

            {/* Video Tab Selector */}
            <div className="flex border-t border-slate-200 bg-slate-50 px-4 pt-2 gap-2 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setActiveTab('transcript')}
                className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'transcript'
                    ? 'bg-white text-sky-800 border-t-2 border-sky-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-4 h-4 text-sky-600" />
                <span>Naskah Adegan Interaktif</span>
              </button>

              <button
                onClick={() => setActiveTab('keypoints')}
                className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'keypoints'
                    ? 'bg-white text-sky-800 border-t-2 border-sky-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Poin Buku Ajar ({selectedVideo.keyPoints.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('quiz')}
                className={`px-4 py-2.5 rounded-t-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'quiz'
                    ? 'bg-white text-sky-800 border-t-2 border-sky-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Award className="w-4 h-4 text-sky-600" />
                <span>Kuis Pemahaman (+20 XP)</span>
                {quizPassed && <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />}
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-6">
              {activeTab === 'transcript' && (
                <div className="space-y-3.5">
                  {selectedVideo.transcript.map((line, idx) => {
                    const isSaved = isLineSaved(line.arabic);
                    const isCurrent = idx === currentSceneIdx;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleJumpScene(idx)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 ${
                          isCurrent
                            ? 'bg-sky-50 border-sky-400 shadow-sm'
                            : 'bg-slate-50/80 hover:bg-amber-50/40 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              isCurrent ? 'bg-sky-700 text-white' : 'bg-sky-100 text-sky-800'
                            }`}>
                              {idx + 1}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJumpScene(idx);
                              }}
                              className="p-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer"
                              title="Dengarkan Adegan Ini"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveTranscriptLine(line);
                              }}
                              disabled={isSaved}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isSaved
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-white hover:bg-slate-200 text-slate-600 border border-slate-300'
                              }`}
                              title={isSaved ? 'Tersimpan di Kamus' : 'Simpan ke Kamus Saya'}
                            >
                              {isSaved ? (
                                <BookmarkCheck className="w-3.5 h-3.5 text-sky-600" />
                              ) : (
                                <BookmarkPlus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          <div className="text-right dir-rtl" dir="rtl">
                            <p className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 leading-relaxed">
                              {line.arabic}
                            </p>
                          </div>
                        </div>

                        <div className="pl-8 text-left">
                          <p className="text-xs text-slate-500 italic font-mono">
                            "{line.transliteration}"
                          </p>
                          <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-0.5">
                            {line.indonesian}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'keypoints' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 mb-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>Ringkasan {selectedVideo.maharah}</span>
                    </h3>
                  </div>
                  {selectedVideo.keyPoints.map((point, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3"
                    >
                      <div className="w-5 h-5 rounded-full bg-sky-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
                        {point}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'quiz' && selectedVideo.checkpointQuiz && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-sky-700">
                      Uji Pemahaman Animasi • Hadiah +20 XP
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                      {selectedVideo.checkpointQuiz.question}
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {selectedVideo.checkpointQuiz.options.map((opt, optIdx) => {
                      const isChosen = quizAnswered === optIdx;
                      const isCorrect = optIdx === selectedVideo.checkpointQuiz?.answerIndex;

                      let btnStyle = 'border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 text-slate-800';
                      if (quizAnswered !== null) {
                        if (isCorrect) {
                          btnStyle = 'border-sky-500 bg-sky-50 text-sky-900 font-bold';
                        } else if (isChosen) {
                          btnStyle = 'border-rose-400 bg-rose-50 text-rose-900 font-semibold';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          onClick={() => handleAnswerQuiz(optIdx)}
                          disabled={quizAnswered !== null}
                          className={`w-full p-4 rounded-2xl border-2 text-left text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-between ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {quizAnswered !== null && isCorrect && (
                            <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0" />
                          )}
                          {quizAnswered !== null && isChosen && !isCorrect && (
                            <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {quizAnswered !== null && (
                    <div className={`p-4 rounded-2xl text-xs leading-relaxed ${
                      quizPassed
                        ? 'bg-sky-50 border border-sky-300 text-sky-950'
                        : 'bg-rose-50 border border-rose-300 text-rose-950'
                    }`}>
                      <div className="font-bold flex items-center gap-1.5 mb-1">
                        {quizPassed ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-sky-600" />
                            <span>Mumtaz! Jawabanmu benar (+20 XP diraih)</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-rose-600" />
                            <span>Jawaban belum tepat. Simak penjelasannya:</span>
                          </>
                        )}
                      </div>
                      <p>{selectedVideo.checkpointQuiz.explanation}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right 1 Col: 4 Maharah Episode Directory */}
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900 text-white border border-amber-500/30 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-2">
              <Film className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-sm">Episode 4 Maharah</h3>
            </div>
            <span className="text-xs text-sky-400 font-semibold">
              Buku Ajar Lengkap
            </span>
          </div>

          <div className="space-y-2.5">
            {VIDEO_LESSONS_DATA.map((video) => {
              const isSelected = selectedVideo.id === video.id;
              return (
                <button
                  key={video.id}
                  onClick={() => handleSelectVideo(video)}
                  className={`w-full p-4 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-gradient-to-r from-sky-800 to-[#071a2e] text-white border-amber-400/60 shadow-lg shadow-sky-950/40'
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-500/40 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                      isSelected ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {video.maharah.split(' ')[1] || `Bab ${video.bab}`}
                    </span>
                    <span className={`text-[11px] flex items-center gap-1 font-semibold ${
                      isSelected ? 'text-sky-200' : 'text-slate-400'
                    }`}>
                      <Clock className="w-3 h-3" />
                      <span>{video.duration}</span>
                    </span>
                  </div>

                  <h4 className="font-bold text-sm mt-2 leading-snug">
                    {video.title}
                  </h4>
                  <p className={`font-arabic text-xs font-semibold mt-1 ${
                    isSelected ? 'text-amber-300' : 'text-sky-800'
                  }`}>
                    {video.arabicTitle}
                  </p>

                  <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <span className={isSelected ? 'text-sky-300' : 'text-slate-500'}>
                      {video.transcript.length} Adegan Suara
                    </span>
                    <div className="flex items-center gap-1 font-bold">
                      <Play className="w-3 h-3 fill-current" />
                      <span>{isSelected ? 'Aktif' : 'Putar Teater'}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#071a2e] to-[#061526] border border-amber-500/30 text-white text-center">
            <span className="font-arabic text-amber-300 text-lg font-bold">الْحَجُّ وَالْعُمْرَةُ</span>
            <p className="text-xs font-bold text-white mt-1">
              Karya: Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil
            </p>
            <p className="text-[10px] text-sky-300/80 mt-0.5">
              Buku Ajar Madrasah Aliyah Semester Gasal / XII
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MATERI ISTIMA' HALAMAN 6 & 7 (VIDEO QR + LATIHAN RUMPANG) */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Page 6 Video Arabiyyah Baina Yadaik + QR + Catatan Menyimak */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800 bg-sky-100 px-3 py-1 rounded-full">
              <QrCode className="w-3.5 h-3.5" />
              <span>Tugas Istima&apos; Buku Ajar · Halaman 6</span>
            </span>
            <span className="text-xs font-semibold text-slate-500">{BOOK_METADATA.page6Video.duration}</span>
          </div>

          <p className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 text-right leading-relaxed" dir="rtl">
            {BOOK_METADATA.page6Video.instructionArabic}
          </p>
          <p className="text-xs text-slate-600">{BOOK_METADATA.page6Video.instructionIndo}</p>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="sm:col-span-8 space-y-2">
              <div className="rounded-xl overflow-hidden border border-slate-300 bg-white">
                <img
                  src={BOOK_METADATA.page6Video.thumbUrl}
                  alt={BOOK_METADATA.page6Video.title}
                  className="w-full h-44 object-cover"
                />
              </div>
              {BOOK_METADATA.page6Video.youtubeUrl && (
                <a
                  href={BOOK_METADATA.page6Video.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Buka Video RPP di YouTube (Arabiyyah Bayna Yadaik)</span>
                </a>
              )}
            </div>
            <div className="sm:col-span-4 flex flex-col items-center justify-center text-center gap-2">
              <div className="w-32 h-32 rounded-xl overflow-hidden border border-amber-300 bg-white p-1 shadow-xs">
                <img
                  src={BOOK_METADATA.page6Video.qrUrl}
                  alt="QR Code Video Halaman 6"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[11px] font-bold text-slate-700">Pindai QR Video Hlm. 6</span>
            </div>
          </div>

          <form onSubmit={handleSaveP6Note} className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              Tuliskan Hasil / Kosakata yang Kamu Simak (Halaman 6):
            </label>
            <textarea
              rows={3}
              value={p6Note}
              onChange={(e) => {
                setP6Note(e.target.value);
                setP6SavedBanner(false);
              }}
              placeholder="Contoh: Saya menyimak kosakata يعتمر، يطوف حول الكعبة، tujuh putaran thawaf, dan percakapan Salim & Jamil..."
              className="w-full rounded-2xl border border-slate-300 p-3 text-xs text-slate-900 focus:outline-none focus:border-sky-600"
            />
            <div className="flex items-center justify-between gap-3">
              <button
                type="submit"
                disabled={!p6Note.trim()}
                className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan Catatan Simak (+15 XP)</span>
              </button>
              {p6SavedBanner && (
                <span className="text-xs font-bold text-emerald-700">
                  Catatan tersimpan &amp; progres P1 tercatat!
                </span>
              )}
            </div>
          </form>
        </div>

        {/* Page 7 Teacher-Read Cloze Listening */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-amber-100 px-3 py-1 rounded-full">
              <Headphones className="w-3.5 h-3.5" />
              <span>Istima&apos; Bacaan Ustadz · Halaman 7</span>
            </span>
          </div>

          <div>
            <p className="font-arabic text-lg font-bold text-sky-900 text-right" dir="rtl">
              اِسْتَمِعْ قِرَاءَةَ الْأُسْتَاذِ ثُمَّ أَكْمِلِ الْجُمَلَ!
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Putar audio kalimat teks <strong>العمرة مع أسرتي</strong>, lalu pilih kata rumpang yang tepat sesuai bacaan!
            </p>
          </div>

          <div className="space-y-3">
            {page7ClozeItems.map((item, idx) => {
              const chosen = p7Selected[idx];
              const isRight = chosen === item.correctIdx;
              return (
                <div key={idx} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500">Audio {idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => {
                        speakArabic(item.fullArabic, { speed: 'slow' });
                        void markSessionActivity('p1', 's2');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Dengar Kalimat</span>
                    </button>
                  </div>
                  <p className="font-arabic text-lg font-bold text-slate-900 text-right leading-loose" dir="rtl">
                    {item.maskedArabic}
                  </p>
                  <div className="flex flex-wrap gap-1.5 justify-end" dir="rtl">
                    {item.options.map((opt, optIdx) => {
                      let btnCls = 'bg-white border-slate-300 text-slate-800 hover:border-sky-400';
                      if (p7Checked) {
                        if (optIdx === item.correctIdx) btnCls = 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold';
                        else if (chosen === optIdx) btnCls = 'bg-rose-100 border-rose-400 text-rose-900';
                      } else if (chosen === optIdx) {
                        btnCls = 'bg-sky-700 border-sky-700 text-white font-bold';
                      }
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={p7Checked}
                          onClick={() => setP7Selected((prev) => ({ ...prev, [idx]: optIdx }))}
                          className={`px-3 py-1 rounded-xl border font-arabic text-base cursor-pointer transition-colors ${btnCls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {p7Checked && (
                    <p className={`text-[11px] font-semibold ${isRight ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {isRight ? 'Benar! ' : 'Perhatikan audio: '}
                      {item.meaning}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {!p7Checked ? (
            <button
              type="button"
              disabled={Object.keys(p7Selected).length < page7ClozeItems.length}
              onClick={() => {
                setP7Checked(true);
                void markSessionActivity('p1', 's2');
                void awardXP(15);
              }}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Periksa Jawaban Istima&apos; (+15 XP)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setP7Selected({});
                setP7Checked(false);
              }}
              className="w-full py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Ulangi Latihan Hlm. 7
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
