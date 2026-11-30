import React, { useEffect, useState } from 'react';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import { MUFRODAT_DATA } from '../data/learningData';
import { MEETING_ACHIEVEMENT_BADGES } from './AchievementsPanel';
import { useAuth } from '../context/AuthContext';
import { speakArabic } from '../lib/audio';
import { MeetingStepId, PertemuanId } from '../types';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Clock,
  BookOpen,
  Gamepad2,
  Award,
  MonitorPlay,
  Volume2,
  UserCheck,
  ArrowRight,
  RotateCcw,
  Sparkles,
  X,
  ClipboardCheck,
  Users,
  Eye,
  BookOpenCheck,
  Headphones,
  Film,
  FileText,
  ExternalLink,
} from 'lucide-react';

interface MeetingsViewProps {
  initialMeetingId?: PertemuanId;
  onNavigate: (tab: string) => void;
  onOpenPresentation: (meetingId: PertemuanId, startSlide?: number) => void;
}

export const MeetingsView: React.FC<MeetingsViewProps> = ({
  initialMeetingId = 'p1',
  onNavigate,
  onOpenPresentation,
}) => {
  const {
    userProfile,
    sessionProgressMap,
    joinedClass,
    teacherClasses,
    activeClassCode,
    classMembers,
    recordSessionQuizScore,
    markSessionActivity,
    awardXP,
    isStudentPreview,
  } = useAuth();

  const isGuru = userProfile?.role === 'guru' && !isStudentPreview;
  const activeTeacherClass = teacherClasses.find((c) => c.classCode === activeClassCode) || null;

  const [selectedMeetingId, setSelectedMeetingId] = useState<PertemuanId>(initialMeetingId);
  const [activeStepId, setActiveStepId] = useState<MeetingStepId>('s1');
  const [teacherPreviewQuiz, setTeacherPreviewQuiz] = useState<boolean>(false);
  const [showRppDrawer, setShowRppDrawer] = useState<boolean>(false);
  const [showIstimaText, setShowIstimaText] = useState<boolean>(false);
  const [rppSummaryInput, setRppSummaryInput] = useState<string>(
    () => localStorage.getItem('albayan_p1_rpp_summary') || ''
  );
  const [rppVocabInput, setRppVocabInput] = useState<string>(
    () => localStorage.getItem('albayan_p1_rpp_vocab') || ''
  );
  const [rppSavedBanner, setRppSavedBanner] = useState<boolean>(false);

  // Embedded Per-Meeting Evaluation Quiz State
  const [quizStarted, setQuizStarted] = useState<boolean>(false);
  const [qIndex, setQIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answerRevealed, setAnswerRevealed] = useState<boolean>(false);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [quizCompleted, setQuizCompleted] = useState<boolean>(false);
  const [savingQuiz, setSavingQuiz] = useState<boolean>(false);

  useEffect(() => {
    setSelectedMeetingId(initialMeetingId);
  }, [initialMeetingId]);

  // Reset quiz local state when switching between Pertemuan 1-4
  useEffect(() => {
    setQuizStarted(false);
    setTeacherPreviewQuiz(false);
    setQIndex(0);
    setSelectedOption(null);
    setAnswerRevealed(false);
    setCorrectCount(0);
    setQuizCompleted(false);
  }, [selectedMeetingId]);

  const activeMeeting =
    MEETINGS_CURRICULUM.find((m) => m.id === selectedMeetingId) || MEETINGS_CURRICULUM[0];
  const progress = sessionProgressMap[activeMeeting.id];
  const activeStep =
    activeMeeting.steps.find((s) => s.stepId === activeStepId) || activeMeeting.steps[0];

  const activeClassAttendedCount = classMembers.filter(
    (mem) => mem.attendance?.[activeMeeting.id]
  ).length;
  const activeClassCompletedCount = classMembers.filter(
    (mem) => mem.completedSessions?.[activeMeeting.id]
  ).length;
  const activeClassScores = classMembers
    .map((mem) => mem.scores?.[activeMeeting.id])
    .filter((v): v is number => typeof v === 'number');
  const activeClassAvg =
    activeClassScores.length > 0
      ? Math.round(activeClassScores.reduce((a, b) => a + b, 0) / activeClassScores.length)
      : null;

  const handleAutoStep1 = () => {
    if (!isGuru) {
      void markSessionActivity(activeMeeting.id, 's1');
    }
  };

  const handleSaveRppTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rppSummaryInput.trim() && !rppVocabInput.trim()) return;
    localStorage.setItem('albayan_p1_rpp_summary', rppSummaryInput.trim());
    localStorage.setItem('albayan_p1_rpp_vocab', rppVocabInput.trim());
    setRppSavedBanner(true);
    if (!isGuru) {
      void markSessionActivity('p1', 's3');
      await awardXP(15);
    }
  };

  // Exact 10 RPP Page 2 Kosakata IDs in order
  const rppKosakataIds = [
    'muf-hu-4',
    'muf-hu-1',
    'muf-hu-3',
    'muf-hu-2',
    'muf-hu-5b',
    'muf-hu-5',
    'muf-hu-4b',
    'muf-hu-3b',
    'muf-hu-6',
    'muf-hu-5c',
  ];
  const rppKosakataItems = rppKosakataIds
    .map((id) => MUFRODAT_DATA.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const questions = activeMeeting.evaluationQuiz;
  const currentQ = questions[qIndex];

  const handleSelectQuizOption = (idx: number) => {
    if (answerRevealed) return;
    setSelectedOption(idx);
    setAnswerRevealed(true);
    if (idx === currentQ.correctIndex) {
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNextQuizQuestion = async () => {
    if (qIndex + 1 < questions.length) {
      setQIndex((prev) => prev + 1);
      setSelectedOption(null);
      setAnswerRevealed(false);
    } else {
      if (isGuru) {
        setQuizCompleted(true);
        return;
      }
      setSavingQuiz(true);
      try {
        const finalCorrect = correctCount;
        const pct = Math.round((finalCorrect / questions.length) * 100);
        await recordSessionQuizScore(
          activeMeeting.id,
          pct,
          finalCorrect,
          questions.length,
          `Evaluasi Pertemuan ${activeMeeting.meetingNumber}: ${activeMeeting.maharahLabel}`
        );
        setQuizCompleted(true);
      } finally {
        setSavingQuiz(false);
      }
    }
  };

  const restartMeetingQuiz = () => {
    setQuizStarted(true);
    setQIndex(0);
    setSelectedOption(null);
    setAnswerRevealed(false);
    setCorrectCount(0);
    setQuizCompleted(false);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-14">
      {/* 4-Meeting Selector Bar (All 4 Pertemuan Always Unlocked) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {MEETINGS_CURRICULUM.map((m) => {
          const isSelected = m.id === activeMeeting.id;
          const p = sessionProgressMap[m.id];
          const doneStepsCount = p?.completedSteps?.length || 0;
          const classAttended = classMembers.filter((mem) => mem.attendance?.[m.id]).length;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMeetingId(m.id);
                setActiveStepId('s1');
              }}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected
                  ? 'bg-[#07172b] text-white border-amber-400/60 shadow-lg'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-sky-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isSelected ? 'text-amber-300' : 'text-sky-700'
                  }`}
                >
                  Pertemuan {m.meetingNumber}
                </span>
                {isGuru ? (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isSelected ? 'text-amber-200' : 'text-slate-500'
                    }`}
                  >
                    {classMembers.length > 0 ? `${classAttended}/${classMembers.length} Hadir` : m.duration}
                  </span>
                ) : p?.completed ? (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      isSelected ? 'text-emerald-300' : 'text-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Tuntas</span>
                  </span>
                ) : (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isSelected ? 'text-sky-200' : 'text-slate-500'
                    }`}
                  >
                    {doneStepsCount}/4 Langkah
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-display font-bold text-sm leading-snug">{m.maharahLabel}</h3>
                <p
                  className={`text-xs mt-0.5 ${
                    isSelected ? 'text-sky-200/90' : 'text-slate-500'
                  }`}
                >
                  {m.pagesRef}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Meeting Header Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-amber-500/25 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-bold">
              {isGuru && (
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold uppercase tracking-wider text-[11px]">
                  Mode Fasilitator Guru
                </span>
              )}
              <span>Pertemuan {activeMeeting.meetingNumber} dari 4</span>
              <span aria-hidden="true">·</span>
              <span>{activeMeeting.pagesRef}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-sky-200">
                <Clock className="w-3.5 h-3.5" />
                {activeMeeting.duration}
              </span>
              {!isGuru && joinedClass && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">
                    Kelas: {joinedClass.className} ({joinedClass.classCode})
                  </span>
                </>
              )}
              {isGuru && activeTeacherClass && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">
                    Kelas Aktif: {activeTeacherClass.className} ({activeTeacherClass.classCode})
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {activeMeeting.title}
              </h1>
              <span className="font-arabic text-xl sm:text-2xl text-amber-300 font-bold">
                {activeMeeting.maharahArabic}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-sky-100/90 max-w-3xl leading-relaxed">
              <strong className="text-white">Tujuan Pertemuan:</strong> {activeMeeting.objective}
            </p>
          </div>

          {/* Projector Presentation Mode + Role-Specific Secondary Action */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenPresentation(activeMeeting.id, 0)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-md shadow-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="w-4 h-4" />
              <span>Mode Presentasi (Proyektor)</span>
            </button>

            {isGuru ? (
              <button
                type="button"
                onClick={() => onNavigate('teacher')}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-amber-300" />
                <span>Rekap &amp; PDF Kelas</span>
              </button>
            ) : (
              <div
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border whitespace-nowrap ${
                  progress?.completed
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-white/10 border-white/20 text-sky-100'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>{progress?.completed ? 'Pertemuan Tuntas' : 'Progres Otomatis'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Status Summary Strip */}
        {isGuru ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-sky-800/60 text-xs tabular-nums">
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Kelas Aktif</p>
              <p className="font-bold text-amber-300 mt-0.5 truncate">
                {activeTeacherClass ? activeTeacherClass.classCode : 'Belum Dipilih'}
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Murid Hadir P{activeMeeting.meetingNumber}</p>
              <p className="font-bold text-emerald-300 mt-0.5">
                {classMembers.length > 0
                  ? `${activeClassAttendedCount} / ${classMembers.length} Murid`
                  : '0 Murid'}
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Rata-Rata Evaluasi P{activeMeeting.meetingNumber}</p>
              <p className="font-bold text-sky-300 mt-0.5">
                {activeClassAvg !== null ? `${activeClassAvg} / 100` : 'Belum Ada Nilai'}
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Murid Tuntas P{activeMeeting.meetingNumber}</p>
              <p className="font-bold text-white mt-0.5">
                {classMembers.length > 0
                  ? `${activeClassCompletedCount} / ${classMembers.length} Murid`
                  : '0 Murid'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-sky-800/60 text-xs tabular-nums">
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Kehadiran</p>
              <p className={`font-bold mt-0.5 ${progress?.attended ? 'text-emerald-300' : 'text-amber-300'}`}>
                {progress?.attended ? 'Hadir Tercatat' : 'Belum Presensi'}
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Langkah Selesai</p>
              <p className="font-bold text-white mt-0.5">
                {progress?.completedSteps?.length || 0} / 4 Langkah
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Nilai Evaluasi</p>
              <p className="font-bold text-sky-300 mt-0.5">
                {progress?.quizTaken ? `${progress.quizScore} / 100` : 'Belum Dikerjakan'}
              </p>
            </div>
            <div className="bg-slate-950/50 rounded-xl px-3.5 py-2.5 border border-sky-800/50">
              <p className="text-slate-400">Status Pertemuan</p>
              <p className={`font-bold mt-0.5 ${progress?.completed ? 'text-emerald-300' : 'text-slate-200'}`}>
                {progress?.completed ? 'Tuntas Otomatis' : 'Sedang Berlangsung'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible RPP Perangkat Pembelajaran Panel (Pertemuan 1 RPP) */}
      {activeMeeting.rppIdentity && (
        <div className="bg-white rounded-3xl border border-amber-300/80 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRppDrawer((v) => !v)}
            className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-left bg-amber-50/70 hover:bg-amber-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                  Dokumen RPP Resmi · TP {activeMeeting.rppIdentity.tahunPelajaran}
                </p>
                <p className="font-display font-bold text-sm text-slate-900">
                  {activeMeeting.rppIdentity.pendekatan} · Metode {activeMeeting.rppIdentity.metode}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800">
              <span>{showRppDrawer ? 'Tutup Rincian RPP' : 'Lihat KD, IPK, Tujuan & Rubrik RPP'}</span>
              {showRppDrawer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {showRppDrawer && (
            <div className="p-6 border-t border-amber-200/70 space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <p className="text-slate-500">Bidang Studi / Instansi</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {activeMeeting.rppIdentity.bidangStudi} · {activeMeeting.rppIdentity.instansi}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Kelas / Semester</p>
                  <p className="font-bold text-slate-900 mt-0.5">{activeMeeting.rppIdentity.kelasSemester}</p>
                </div>
                <div>
                  <p className="text-slate-500">Media Pembelajaran</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {activeMeeting.rppIdentity.media.join(', ')}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Guru Bidang Studi</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {activeMeeting.rppIdentity.guruPengampu}
                    {activeMeeting.rppIdentity.nip ? ` (NIP ${activeMeeting.rppIdentity.nip})` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-extrabold text-sky-900 uppercase tracking-wider">
                    A. Kompetensi Dasar (KD)
                  </p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-700 leading-relaxed">
                    {activeMeeting.rppIdentity.kompetensiDasar.map((kd, i) => (
                      <li key={i}>{kd}</li>
                    ))}
                  </ol>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-extrabold text-sky-900 uppercase tracking-wider">
                    B. Indikator Keberhasilan (IPK)
                  </p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-700 leading-relaxed">
                    {activeMeeting.rppIdentity.indikatorPencapaian.map((ipk, i) => (
                      <li key={i}>{ipk}</li>
                    ))}
                  </ol>
                </div>

                <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 space-y-2">
                  <p className="font-extrabold text-sky-900 uppercase tracking-wider">
                    C. Tujuan Pembelajaran
                  </p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-800 leading-relaxed">
                    {activeMeeting.rppIdentity.tujuanPembelajaran.map((tp, i) => (
                      <li key={i}>{tp}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {activeMeeting.rubric && (
                <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
                  <p className="font-extrabold text-amber-950 uppercase tracking-wider">
                    H. Rubrik Penilaian RPP (Total Bobot 100)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
                    {activeMeeting.rubric.map((r) => (
                      <div key={r.aspect} className="p-3 rounded-xl bg-white border border-amber-200/80">
                        <p className="text-[11px] text-slate-600 leading-snug">{r.aspect}</p>
                        <p className="font-display font-extrabold text-base text-sky-800 mt-1">
                          Bobot {r.weight}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step-by-Step Classroom Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail: 4 Sequential Steps */}
        <div className="lg:col-span-4 space-y-2.5">
          <h2 className="font-display font-bold text-sm text-slate-800 uppercase tracking-wider px-1">
            {isGuru ? 'Skenario Mengajar 4 Langkah' : 'Alur Belajar 4 Langkah'}
          </h2>
          {activeMeeting.steps.map((step) => {
            const isActive = step.stepId === activeStepId;
            const isStepDone = !isGuru && progress?.completedSteps?.includes(step.stepId);
            return (
              <button
                key={step.stepId}
                type="button"
                onClick={() => setActiveStepId(step.stepId)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  isActive
                    ? isGuru
                      ? 'bg-amber-50/70 border-amber-500 shadow-sm'
                      : 'bg-sky-50 border-sky-600 shadow-sm'
                    : 'bg-white border-slate-200 hover:border-sky-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 tabular-nums ${
                      isStepDone
                        ? 'bg-emerald-600 text-white'
                        : isActive
                        ? isGuru
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-sky-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {isStepDone ? <Check className="w-4 h-4" /> : step.stepNumber}
                  </div>
                  <div>
                    <p className={`text-xs font-bold ${isGuru ? 'text-amber-800' : 'text-sky-700'}`}>
                      {step.phaseLabel} · {step.duration}
                    </p>
                    <h3 className="font-display font-bold text-sm text-slate-900 mt-0.5">
                      {step.title}
                    </h3>
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 shrink-0 mt-1 ${
                    isActive ? (isGuru ? 'text-amber-700' : 'text-sky-700') : 'text-slate-400'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Right Detail Workspace for Active Step */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <span className={`text-xs font-extrabold uppercase tracking-wider ${isGuru ? 'text-amber-800' : 'text-sky-700'}`}>
                Langkah {activeStep.stepNumber} · {activeStep.phaseLabel} ({activeStep.duration})
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                {activeStep.title}
              </h2>
            </div>

            {isGuru ? (
              <button
                type="button"
                onClick={() => onOpenPresentation(activeMeeting.id, activeStep.stepNumber - 1)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-colors"
              >
                <MonitorPlay className="w-4 h-4" />
                <span>Tayangkan Slide Langkah {activeStep.stepNumber}</span>
              </button>
            ) : (
              <div
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 self-start sm:self-auto ${
                  progress?.completedSteps?.includes(activeStep.stepId)
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 ${
                    progress?.completedSteps?.includes(activeStep.stepId)
                      ? 'text-emerald-600'
                      : 'text-slate-400'
                  }`}
                />
                <span>
                  {progress?.completedSteps?.includes(activeStep.stepId)
                    ? 'Tercatat Otomatis'
                    : 'Otomatis saat dipelajari'}
                </span>
              </div>
            )}
          </div>

          {/* Student & Teacher Instructions (Role-Ordered) */}
          <div className="space-y-3">
            {isGuru ? (
              <>
                <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-xs sm:text-sm text-amber-950 leading-relaxed">
                  <p className="font-extrabold text-amber-900 mb-1 flex items-center gap-1.5">
                    <BookOpenCheck className="w-4 h-4" />
                    <span>Skenario Mengajar Guru:</span>
                  </p>
                  <p>{activeStep.teacherInstruction}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <span className="font-bold text-slate-800">Instruksi yang dilihat murid: </span>
                  <span>{activeStep.studentInstruction}</span>
                </div>
              </>
            ) : (
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed">
                <p className="font-extrabold text-sky-900 mb-1">Panduan Murid:</p>
                <p>{activeStep.studentInstruction}</p>
              </div>
            )}
          </div>

          {/* STEP 1: Presensi & Apersepsi Audio (Student Check-in vs Teacher Live Attendance Roster) */}
          {activeStep.stepId === 's1' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-[#f8f7f2] border border-amber-200/90 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    Kalimat Pemantik &amp; Apersepsi
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      speakArabic(activeMeeting.apersepsiArabic);
                      handleAutoStep1();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Dengarkan Audio Penutur Asli</span>
                  </button>
                </div>

                <p
                  dir="rtl"
                  className="font-arabic text-2xl sm:text-3xl font-bold text-slate-950 text-right leading-[2]"
                >
                  {activeMeeting.apersepsiArabic}
                </p>

                <div className="pt-2 border-t border-amber-200/70 space-y-1">
                  <p className="text-xs font-mono font-semibold text-amber-900">
                    {activeMeeting.apersepsiTrans}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-800 font-medium">
                    {activeMeeting.apersepsiMeaning}
                  </p>
                </div>
              </div>

              {isGuru ? (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-sky-700" />
                      <h3 className="font-display font-bold text-sm text-slate-900">
                        Pantauan Kehadiran Kelas P{activeMeeting.meetingNumber}{' '}
                        {activeTeacherClass ? `(${activeTeacherClass.classCode})` : ''}
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums">
                      {activeClassAttendedCount}/{classMembers.length} Hadir
                    </span>
                  </div>

                  {classMembers.length === 0 ? (
                    <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {activeClassCode
                          ? `Belum ada murid di kelas ${activeClassCode}. Arahkan murid memasukkan Kode Kelas.`
                          : 'Buat atau pilih kelas di Dashboard Guru untuk memantau presensi murid secara real-time.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('teacher')}
                        className="font-bold text-sky-700 hover:underline cursor-pointer"
                      >
                        Kelola Kelas →
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {classMembers.map((mem) => {
                        const isPresent = Boolean(mem.attendance?.[activeMeeting.id]);
                        return (
                          <div
                            key={mem.studentUid}
                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs"
                          >
                            <span className="font-semibold text-slate-800 truncate pr-2">
                              {mem.displayName}
                            </span>
                            <span
                              className={`font-bold shrink-0 ${
                                isPresent ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {isPresent ? 'Hadir' : 'Belum'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveStepId('s2')}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Lanjut ke Langkah 2</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div
                    className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                      progress?.attended
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-sky-50 border-sky-200 text-sky-900'
                    }`}
                  >
                    <UserCheck className={`w-4 h-4 shrink-0 ${progress?.attended ? 'text-emerald-600' : 'text-sky-700'}`} />
                    <span>
                      {progress?.attended
                        ? `Kehadiran Pertemuan ${activeMeeting.meetingNumber} Tercatat Otomatis`
                        : 'Presensi otomatis tercatat saat menyimak audio apersepsi atau lanjut langkah.'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      handleAutoStep1();
                      setActiveStepId('s2');
                    }}
                    className="px-5 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>Lanjut ke Langkah 2</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Inti Materi Buku Ajar & RPP */}
          {activeStep.stepId === 's2' && (
            <div className="space-y-5">
              {/* Pertemuan 1 RPP Direct Materials: Video Pembelajaran, 10 Kosakata Gambar & Audio Bacaan Ustadz */}
              {activeMeeting.id === 'p1' && activeMeeting.rppIdentity && (
                <>
                  {/* 1. Video Materi RPP (Arabiyyah Bayna Yadaik) */}
                  {activeMeeting.rppIdentity.videoYoutubeId && (
                    <div className="p-5 rounded-2xl bg-[#f8f7f2] border border-amber-200/90 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                          <Film className="w-4 h-4 text-amber-700" />
                          <span>D. Video Materi Pembelajaran RPP</span>
                        </span>
                        {activeMeeting.rppIdentity.videoYoutubeUrl && (
                          <a
                            href={activeMeeting.rppIdentity.videoYoutubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => !isGuru && void markSessionActivity('p1', 's2')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Buka di YouTube</span>
                          </a>
                        )}
                      </div>

                      {activeMeeting.rppIdentity.videoInstructionArabic && (
                        <p
                          dir="rtl"
                          className="font-arabic text-xl font-bold text-slate-950 text-right leading-relaxed"
                        >
                          {activeMeeting.rppIdentity.videoInstructionArabic}
                        </p>
                      )}

                      <div className="aspect-video w-full rounded-2xl overflow-hidden border border-slate-300 bg-slate-950">
                        <iframe
                          src={`https://www.youtube.com/embed/${activeMeeting.rppIdentity.videoYoutubeId}`}
                          title="Video Pembelajaran Maharah Istima RPP"
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    </div>
                  )}

                  {/* 2. 10 Kosakata Bergambar RPP Halaman 2 */}
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-sm text-slate-900">
                          10 Kosakata Inti Bergambar (RPP Hlm. 2)
                        </h3>
                        <p className="text-xs text-slate-500">
                          Klik setiap gambar kosakata untuk mendengarkan pelafalan Arab secara lambat &amp; jelas.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          speakArabic(
                            rppKosakataItems.map((k) => k.arabic).join(' ، '),
                            { speed: 'slow' }
                          );
                          if (!isGuru) void markSessionActivity('p1', 's2');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Putar Semua (10 Kata)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {rppKosakataItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            speakArabic(item.arabic, { speed: 'slow' });
                            if (!isGuru) void markSessionActivity('p1', 's2');
                          }}
                          className="group p-2.5 rounded-2xl bg-[#FAF4E8] border border-amber-200/80 hover:border-sky-600 hover:shadow-sm transition-all text-center flex flex-col items-center gap-1.5 cursor-pointer"
                        >
                          {item.imageUrl && (
                            <div className="w-full h-20 rounded-xl overflow-hidden bg-white border border-amber-200/60">
                              <img
                                src={item.imageUrl}
                                alt={item.meaning}
                                className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                              />
                            </div>
                          )}
                          <p dir="rtl" className="font-arabic text-lg font-bold text-slate-950 leading-tight pt-0.5">
                            {item.arabic}
                          </p>
                          <p className="text-[11px] font-semibold text-sky-800 leading-tight line-clamp-2">
                            {item.meaning}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Audio Bacaan Ustadz Teks Penuh RPP Hlm. 4 */}
                  {activeMeeting.istimaTest && (
                    <div className="p-5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Headphones className="w-4 h-4 text-sky-700" />
                          <h3 className="font-display font-bold text-sm text-slate-900">
                            Audio Bacaan Teks RPP: {activeMeeting.istimaTest.titleArabic}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              speakArabic(activeMeeting.istimaTest!.fullTextArabic, { speed: 'slow' });
                              if (!isGuru) void markSessionActivity('p1', 's2');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Putar Audio Teks Penuh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowIstimaText((v) => !v)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer hover:bg-slate-50"
                          >
                            {showIstimaText ? 'Sembunyikan Naskah' : 'Lihat Naskah & Arti'}
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600">
                        {isGuru
                          ? 'Putar audio teks dua kali kepada siswa (sesuai langkah 2b–2c RPP) sebelum latihan kalimat rumpang & meringkas.'
                          : 'Simak audio teks dengan teliti tanpa melihat naskah terlebih dahulu, lalu buka naskah jika perlu mencocokkan harakat.'}
                      </p>

                      {(showIstimaText || isGuru) && (
                        <div className="p-4 rounded-2xl bg-white border border-sky-200 space-y-3">
                          <p dir="rtl" className="font-arabic text-xl font-bold text-slate-950 text-right leading-[2.1]">
                            {activeMeeting.istimaTest.fullTextArabic}
                          </p>
                          <p className="text-xs text-slate-600 border-t border-slate-100 pt-2 leading-relaxed">
                            <strong className="text-slate-800">Terjemahan: </strong>
                            {activeMeeting.istimaTest.fullTextIndo}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-sky-900 font-bold text-sm">
                  <BookOpen className="w-5 h-5 text-sky-700" />
                  <span>
                    Modul Buku Ajar Terkait: {activeMeeting.maharahLabel} ({activeMeeting.pagesRef})
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Buka modul buku ajar interaktif di bawah ini untuk memperdalam latihan kosakata (26 mufrodat flashcard 3D), dialog, bacaan berharakat, atau simulator kaidah.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(activeMeeting.primaryTab)}
                    className="px-5 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>{activeStep.targetModuleLabel || 'Buka Modul Materi'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveStepId('s3')}
                    className="px-4 py-3 rounded-xl border border-slate-300 hover:bg-white text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Lanjut ke Langkah 3</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Aktivitas Interaktif, Latihan RPP & Game */}
          {activeStep.stepId === 's3' && (
            <div className="space-y-5">
              {/* Pertemuan 1 RPP Page 4 Task: Ringkas Isi Teks & Cari Kosakata Sulit */}
              {activeMeeting.id === 'p1' && activeMeeting.istimaTest && (
                <form
                  onSubmit={handleSaveRppTask}
                  className="p-5 rounded-2xl bg-[#f8f7f2] border border-amber-300/80 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                      Tugas Tes Maharah Istima&apos; (RPP Hlm. 4)
                    </span>
                    <button
                      type="button"
                      onClick={() => speakArabic(activeMeeting.istimaTest!.fullTextArabic, { speed: 'slow' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 text-xs font-bold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Putar Ulang Bacaan</span>
                    </button>
                  </div>

                  <p dir="rtl" className="font-arabic text-xl font-bold text-slate-950 text-right leading-relaxed">
                    {activeMeeting.istimaTest.instructionArabic}
                  </p>
                  <p className="text-xs text-slate-600">{activeMeeting.istimaTest.instructionIndo}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">
                        1. Kosakata Sulit &amp; Maknanya (المُفْرَدَاتُ الصَّعُوْبَةُ):
                      </label>
                      <textarea
                        rows={3}
                        value={rppVocabInput}
                        onChange={(e) => {
                          setRppVocabInput(e.target.value);
                          setRppSavedBanner(false);
                        }}
                        placeholder="Contoh: خَلَعْنَا = kami melepas, اتَّجَهْنَا = kami menuju, غَادَرْنَا = kami bertolak..."
                        className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 focus:outline-none focus:border-sky-600"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">
                        2. Ringkasan Wacana Lisan (النَّتِيْجَةُ مِنْ هٰذَا النَّصِّ):
                      </label>
                      <textarea
                        rows={3}
                        value={rppSummaryInput}
                        onChange={(e) => {
                          setRppSummaryInput(e.target.value);
                          setRppSavedBanner(false);
                        }}
                        placeholder="Tuliskan ringkasan perjalanan umrah keluarga dari hari Kamis hingga pulang setelah sepekan di Madinah..."
                        className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 focus:outline-none focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="submit"
                      disabled={!rppSummaryInput.trim() && !rppVocabInput.trim()}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isGuru ? 'Simpan Contoh Jawaban' : 'Simpan Tugas Ringkasan (+15 XP)'}</span>
                    </button>
                    {rppSavedBanner && (
                      <span className="text-xs font-bold text-emerald-700">
                        Tugas ringkasan &amp; kosakata sulit tersimpan!
                      </span>
                    )}
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeMeeting.activityTabs.map((act) => (
                  <button
                    key={act.tab + act.label}
                    type="button"
                    onClick={() => onNavigate(act.tab)}
                    className="text-left p-5 rounded-2xl border border-slate-200 hover:border-sky-500 bg-slate-50/70 hover:bg-sky-50/50 transition-all cursor-pointer flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Gamepad2 className="w-5 h-5 text-amber-700" />
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-700" />
                      </div>
                      <h3 className="font-display font-bold text-sm text-slate-900 group-hover:text-sky-800">
                        {act.label}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{act.desc}</p>
                    </div>
                    <span className="text-xs font-bold text-sky-700">Buka Aktivitas</span>
                  </button>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveStepId('s4')}
                  className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Lanjut ke Evaluasi Pertemuan {activeMeeting.meetingNumber}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Embedded Per-Meeting Evaluation Quiz (Student Interactive vs Teacher Answer Key & Review) */}
          {activeStep.stepId === 's4' && (
            <div className="space-y-5">
              {isGuru && !teacherPreviewQuiz ? (
                <div className="space-y-4">
                  {activeMeeting.rubric && (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                        Rubrik Penilaian RPP Pertemuan {activeMeeting.meetingNumber} (Total 100)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs tabular-nums">
                        {activeMeeting.rubric.map((r) => (
                          <div key={r.aspect} className="p-2.5 rounded-xl bg-white border border-slate-200">
                            <p className="text-[11px] text-slate-600 leading-snug">{r.aspect}</p>
                            <p className="font-bold text-sky-800 mt-1">Bobot {r.weight}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display font-extrabold text-base text-slate-900 flex items-center gap-2">
                        <ClipboardCheck className="w-5 h-5 text-amber-700" />
                        <span>Kunci Jawaban &amp; Pembahasan Evaluasi P{activeMeeting.meetingNumber}</span>
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {questions.length} butir soal evaluasi murid ({activeMeeting.pagesRef}). Gunakan untuk pembahasan bersama di kelas.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTeacherPreviewQuiz(true);
                          setQuizStarted(true);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-sky-700" />
                        <span>Simulasi Kuis</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('teacher')}
                        className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generator Soal AI</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {questions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-display font-bold text-sm text-slate-900">
                            {idx + 1}. {q.question}
                          </p>
                          {q.arabicPhrase && (
                            <button
                              type="button"
                              onClick={() => speakArabic(q.arabicPhrase || '')}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-sky-700 hover:bg-sky-50 cursor-pointer shrink-0"
                              title="Dengarkan pelafalan Arab"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {q.arabicPhrase && (
                          <p dir="rtl" className="font-arabic text-xl font-bold text-slate-900 text-right leading-loose">
                            {q.arabicPhrase}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = optIdx === q.correctIndex;
                            return (
                              <div
                                key={optIdx}
                                className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                                  isCorrect
                                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                    : 'bg-white border-slate-200 text-slate-600'
                                }`}
                              >
                                <span>{opt}</span>
                                {isCorrect && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-xs text-amber-950 bg-amber-50/90 border border-amber-200/80 rounded-xl px-3 py-2">
                          <strong className="text-amber-900">Pembahasan: </strong>
                          {q.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : !quizStarted && !quizCompleted ? (
                <div className="p-6 rounded-2xl bg-[#f8f7f2] border border-amber-300/80 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
                        <ClipboardCheck className="w-5 h-5 text-sky-700" />
                        <span>Kuis Evaluasi Pertemuan {activeMeeting.meetingNumber}</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600">
                        {questions.length} butir soal terkurasi dari {activeMeeting.pagesRef}. Skor akan otomatis tercatat pada progres Anda dan rekap kelas guru.
                      </p>
                    </div>
                    {progress?.quizTaken && (
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs text-slate-500">Nilai Terbaik</p>
                        <p className="text-xl font-extrabold text-sky-800">
                          {progress.quizScore}/100
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQuizStarted(true)}
                      className="px-5 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Award className="w-4 h-4" />
                      <span>
                        {progress?.quizTaken
                          ? `Kerjakan Ulang Evaluasi P${activeMeeting.meetingNumber}`
                          : `Mulai Evaluasi Pertemuan ${activeMeeting.meetingNumber}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('quiz')}
                      className="px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>Kuis AI Tambahan</span>
                    </button>
                  </div>
                </div>
              ) : quizCompleted ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <Award className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-slate-900">
                      {isGuru
                        ? `Simulasi Kuis Pertemuan ${activeMeeting.meetingNumber} Selesai`
                        : `Evaluasi Pertemuan ${activeMeeting.meetingNumber} Selesai!`}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      {isGuru
                        ? 'Mode pratinjau guru — skor simulasi tidak disimpan ke data murid.'
                        : `Hasil nilai dan status tuntas Anda telah disimpan${joinedClass ? ` ke kelas ${joinedClass.className}` : ''}.`}
                    </p>
                  </div>

                  <div className="py-4 bg-white rounded-2xl border border-slate-200 max-w-xs mx-auto tabular-nums">
                    <p className="text-3xl font-extrabold text-sky-800">
                      {Math.round((correctCount / questions.length) * 100)} / 100
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Benar {correctCount} dari {questions.length} soal
                    </p>
                  </div>

                  {!isGuru && Math.round((correctCount / questions.length) * 100) > 80 && (() => {
                    const earnedBadge = MEETING_ACHIEVEMENT_BADGES.find(
                      (b) => b.meetingId === activeMeeting.id
                    );
                    if (!earnedBadge) return null;
                    return (
                      <div className="max-w-md mx-auto p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-amber-100/70 border border-amber-400 text-left flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                          <Award className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                            Lencana Pencapaian Diraih!
                          </p>
                          <p className="font-display font-bold text-sm text-slate-950">
                            {earnedBadge.title}{' '}
                            <span className="font-arabic text-amber-800 ml-1">
                              ({earnedBadge.arabicTitle})
                            </span>
                          </p>
                          <p className="text-xs text-amber-900/90">
                            Tersimpan otomatis di koleksi lencana profil Anda.
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap justify-center gap-3">
                    {isGuru && (
                      <button
                        type="button"
                        onClick={() => {
                          setTeacherPreviewQuiz(false);
                          setQuizStarted(false);
                          setQuizCompleted(false);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        Kembali ke Kunci Jawaban
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={restartMeetingQuiz}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isGuru ? 'Ulangi Simulasi' : 'Ulangi Evaluasi'}</span>
                    </button>

                    {activeMeeting.meetingNumber < 4 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextId = `p${activeMeeting.meetingNumber + 1}` as PertemuanId;
                          setSelectedMeetingId(nextId);
                          setActiveStepId('s1');
                        }}
                        className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Lanjut ke Pertemuan {activeMeeting.meetingNumber + 1}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-5 p-5 rounded-2xl bg-slate-50/70 border border-slate-200">
                  <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-200 tabular-nums">
                    <span className="font-bold text-sky-800">
                      Soal {qIndex + 1} dari {questions.length} · Pertemuan {activeMeeting.meetingNumber}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-700">Benar: {correctCount}</span>
                      {isGuru && (
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherPreviewQuiz(false);
                            setQuizStarted(false);
                            setQuizCompleted(false);
                          }}
                          className="text-amber-800 hover:underline font-bold cursor-pointer"
                        >
                          Tutup Simulasi
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-display font-bold text-base text-slate-900">
                      {currentQ.question}
                    </h4>

                    {currentQ.arabicPhrase && (
                      <div className="p-4 rounded-xl bg-white border border-sky-100 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => speakArabic(currentQ.arabicPhrase || '')}
                          className="p-2 rounded-lg text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer shrink-0"
                          title="Dengarkan pelafalan"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <p
                          dir="rtl"
                          className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 text-right leading-loose"
                        >
                          {currentQ.arabicPhrase}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQ.options.map((opt, idx) => {
                      const isPicked = selectedOption === idx;
                      const isRight = idx === currentQ.correctIndex;
                      let btnStyle = 'bg-white hover:bg-sky-50/50 border-slate-200 text-slate-800';
                      if (answerRevealed) {
                        if (isRight) {
                          btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                        } else if (isPicked && !isRight) {
                          btnStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answerRevealed}
                          onClick={() => handleSelectQuizOption(idx)}
                          className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {answerRevealed && isRight && (
                            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                          )}
                          {answerRevealed && isPicked && !isRight && (
                            <X className="w-4 h-4 text-rose-700 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {answerRevealed && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                      <span className="font-bold">Pembahasan: </span>
                      <span>{currentQ.explanation}</span>
                    </div>
                  )}

                  {answerRevealed && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingQuiz}
                        onClick={handleNextQuizQuestion}
                        className="px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {savingQuiz
                            ? 'Menyimpan Skor...'
                            : qIndex + 1 < questions.length
                            ? 'Soal Berikutnya'
                            : 'Selesaikan Evaluasi'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
