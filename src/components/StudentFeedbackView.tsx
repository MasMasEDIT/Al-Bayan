import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import {
  FeedbackCategory,
  FeedbackMeetingScope,
  FeedbackStatus,
  PertemuanId,
  StudentFeedbackRecord,
} from '../types';
import {
  MessageSquarePlus,
  Send,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertCircle,
  Trash2,
  GraduationCap,
  BookOpenCheck,
  ArrowRight,
  Loader2,
  Inbox,
  Check,
} from 'lucide-react';

interface StudentFeedbackViewProps {
  onOpenMeeting?: (meetingId: PertemuanId) => void;
  embeddedInTeacher?: boolean;
  preselectedStudentUid?: string;
  onClearPreselectedStudent?: () => void;
}

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  materi: 'Materi Buku Ajar',
  audio_media: 'Audio & Media Belajar',
  kuis_evaluasi: 'Kuis & Evaluasi',
  perbaikan_nilai: 'Perbaikan Nilai / Tugas',
  catatan_belajar: 'Catatan Belajar',
  tampilan_bug: 'Tampilan & Kendala Teknis',
  saran_fitur: 'Usulan Fitur Baru',
};

const MEETING_LABELS: Record<FeedbackMeetingScope, string> = {
  general: 'Umum / Aplikasi',
  p1: "Pertemuan 1 (Istima')",
  p2: 'Pertemuan 2 (Kalam)',
  p3: "Pertemuan 3 (Qira'ah)",
  p4: 'Pertemuan 4 (Kitabah)',
};

const STATUS_META: Record<
  FeedbackStatus,
  { label: string; className: string; studentNoteLabel: string }
> = {
  baru: {
    label: 'Baru',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
    studentNoteLabel: 'Perlu Dibaca',
  },
  ditinjau: {
    label: 'Ditinjau',
    className: 'bg-sky-50 text-sky-900 border-sky-200',
    studentNoteLabel: 'Ditinjau',
  },
  selesai: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    studentNoteLabel: 'Sudah Dipahami',
  },
};

function formatFeedbackTime(val: unknown): string {
  if (!val) return 'Baru saja';
  try {
    let date: Date | null = null;
    if (
      typeof val === 'object' &&
      val !== null &&
      'toDate' in val &&
      typeof (val as any).toDate === 'function'
    ) {
      date = (val as any).toDate();
    } else if (typeof val === 'string') {
      const parsed = new Date(val);
      if (!Number.isNaN(parsed.getTime())) date = parsed;
    }
    if (!date) return 'Baru saja';
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Baru saja';
  }
}

export const StudentFeedbackView: React.FC<StudentFeedbackViewProps> = ({
  onOpenMeeting,
  embeddedInTeacher = false,
  preselectedStudentUid = '',
  onClearPreselectedStudent,
}) => {
  const {
    userProfile,
    isStudentPreview,
    joinedClass,
    classMembers,
    activeClassCode,
    sessionProgressMap,
    feedbackList,
    feedbackNotice,
    submitStudentFeedback,
    submitTeacherFeedbackForStudent,
    replyToStudentFeedback,
    markFeedbackUnderstood,
    deleteFeedbackItem,
  } = useAuth();

  const isGuru = userProfile?.role === 'guru' && !isStudentPreview;

  // Student submission form state
  const [studentCategory, setStudentCategory] = useState<FeedbackCategory>('materi');
  const [studentMeeting, setStudentMeeting] = useState<FeedbackMeetingScope>('general');
  const [studentTitle, setStudentTitle] = useState<string>('');
  const [studentMessage, setStudentMessage] = useState<string>('');
  const [submittingStudent, setSubmittingStudent] = useState<boolean>(false);
  const [studentFeedbackBanner, setStudentFeedbackBanner] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Teacher -> Student guidance form state
  const [targetStudentUid, setTargetStudentUid] = useState<string>('');
  const [teacherCategory, setTeacherCategory] = useState<FeedbackCategory>('catatan_belajar');
  const [teacherMeeting, setTeacherMeeting] = useState<FeedbackMeetingScope>('p1');
  const [teacherTitle, setTeacherTitle] = useState<string>('');
  const [teacherMessage, setTeacherMessage] = useState<string>('');
  const [submittingTeacher, setSubmittingTeacher] = useState<boolean>(false);
  const [teacherFormBanner, setTeacherFormBanner] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Teacher reply editor per feedback ID
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { status: FeedbackStatus; reply: string }>
  >({});
  const [savingReplyId, setSavingReplyId] = useState<string | null>(null);
  const [teacherInboxFilter, setTeacherInboxFilter] = useState<'all' | FeedbackStatus>('all');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Sync preselected student from TeacherPortalView row click
  useEffect(() => {
    if (preselectedStudentUid) {
      setTargetStudentUid(preselectedStudentUid);
    } else if (!targetStudentUid && classMembers.length > 0) {
      setTargetStudentUid(classMembers[0].studentUid);
    }
  }, [preselectedStudentUid, classMembers, targetStudentUid]);

  const teacherNotesForStudent = useMemo(
    () => feedbackList.filter((f) => f.direction === 'teacher_to_student'),
    [feedbackList]
  );

  const studentSubmittedList = useMemo(
    () => feedbackList.filter((f) => f.direction === 'student_to_teacher'),
    [feedbackList]
  );

  const filteredTeacherInbox = useMemo(() => {
    if (teacherInboxFilter === 'all') return studentSubmittedList;
    return studentSubmittedList.filter((f) => f.status === teacherInboxFilter);
  }, [studentSubmittedList, teacherInboxFilter]);

  // Rule-based deterministic study improvement tips for students (no LLM calls)
  const studyRecommendations = useMemo(() => {
    const tips: {
      meetingId: PertemuanId;
      meetingNumber: number;
      maharahLabel: string;
      statusTag: string;
      tone: 'amber' | 'sky';
      advice: string;
      actionLabel: string;
    }[] = [];

    const remedialMap: Record<PertemuanId, string> = {
      p1: "Ulangi pemutaran audio Mufrodat Al-'Umrah dan simak ulang teks Istima' sebelum mengulang evaluasi.",
      p2: 'Latih kembali dialog Hiwar Salim & Jamil serta deskripsi lisan 4 Kartu Gambar sebelum mengulang evaluasi.',
      p3: "Baca perlahan 4 teks Qira'ah berharakat, periksa uji Benar/Salah (صحيح/خطأ), lalu coba lagi kuis P3.",
      p4: "Gunakan Simulator Anwa'ul Khabar dan latihan menyusun kalimat Mubtada-Khabar sebelum mengulang evaluasi.",
    };

    MEETINGS_CURRICULUM.forEach((m) => {
      const rec = sessionProgressMap[m.id];
      const stepsCount = rec?.completedSteps?.length || 0;
      if (rec?.quizTaken && rec.quizScore < 75) {
        tips.push({
          meetingId: m.id,
          meetingNumber: m.meetingNumber,
          maharahLabel: m.maharahLabel,
          statusTag: `Nilai ${rec.quizScore}/100 · Perlu Penguatan`,
          tone: 'amber',
          advice: remedialMap[m.id],
          actionLabel: `Perbaiki P${m.meetingNumber}`,
        });
      } else if (rec?.attended && !rec.quizTaken) {
        tips.push({
          meetingId: m.id,
          meetingNumber: m.meetingNumber,
          maharahLabel: m.maharahLabel,
          statusTag: `${stepsCount}/4 Langkah · Evaluasi Belum`,
          tone: 'sky',
          advice: `Selesaikan langkah tersisa di Pertemuan ${m.meetingNumber} lalu kerjakan kuis evaluasi agar nilai tercatat.`,
          actionLabel: `Lanjutkan P${m.meetingNumber}`,
        });
      } else if (!rec?.attended) {
        tips.push({
          meetingId: m.id,
          meetingNumber: m.meetingNumber,
          maharahLabel: m.maharahLabel,
          statusTag: 'Belum Dimulai',
          tone: 'sky',
          advice: `Buka Pertemuan ${m.meetingNumber} (${m.pagesRef}) untuk mencatat presensi otomatis dan mempelajari materinya.`,
          actionLabel: `Buka P${m.meetingNumber}`,
        });
      }
    });

    return tips;
  }, [sessionProgressMap]);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentFeedbackBanner(null);
    setSubmittingStudent(true);
    try {
      const res = await submitStudentFeedback({
        category: studentCategory,
        meetingId: studentMeeting,
        title: studentTitle,
        message: studentMessage,
      });
      if (res.ok) {
        setStudentTitle('');
        setStudentMessage('');
        setStudentFeedbackBanner({
          type: 'ok',
          text: joinedClass
            ? `Saran & perbaikan berhasil dikirim ke ${joinedClass.teacherName} (${joinedClass.classCode}).`
            : 'Saran & perbaikan berhasil disimpan pada riwayat Anda.',
        });
      } else {
        setStudentFeedbackBanner({
          type: 'err',
          text: res.error || 'Gagal mengirim saran.',
        });
      }
    } finally {
      setSubmittingStudent(false);
    }
  };

  const handleTeacherSendToStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherFormBanner(null);
    const chosen = classMembers.find((m) => m.studentUid === targetStudentUid);
    if (!chosen) {
      setTeacherFormBanner({
        type: 'err',
        text: 'Pilih siswa tujuan terlebih dahulu dari daftar kelas aktif.',
      });
      return;
    }

    setSubmittingTeacher(true);
    try {
      const res = await submitTeacherFeedbackForStudent({
        studentUid: chosen.studentUid,
        studentName: chosen.displayName,
        category: teacherCategory,
        meetingId: teacherMeeting,
        title: teacherTitle,
        message: teacherMessage,
      });
      if (res.ok) {
        setTeacherTitle('');
        setTeacherMessage('');
        onClearPreselectedStudent?.();
        setTeacherFormBanner({
          type: 'ok',
          text: `Catatan saran & perbaikan berhasil dikirim ke ${chosen.displayName}.`,
        });
      } else {
        setTeacherFormBanner({
          type: 'err',
          text: res.error || 'Gagal mengirim catatan untuk siswa.',
        });
      }
    } finally {
      setSubmittingTeacher(false);
    }
  };

  const applyTeacherTemplate = (tpl: 'latihan' | 'remedial' | 'apresiasi') => {
    if (tpl === 'latihan') {
      setTeacherCategory('catatan_belajar');
      setTeacherTitle('Perbanyak Latihan Mufrodat & Pengucapan');
      setTeacherMessage(
        'Silakan ulangi materi dan dengarkan audio penutur Arab di ruang pertemuan agar pelafalan serta pemahaman mufrodat semakin lancar.'
      );
    } else if (tpl === 'remedial') {
      setTeacherCategory('perbaikan_nilai');
      setTeacherTitle('Arahan Perbaikan Nilai Evaluasi');
      setTeacherMessage(
        'Nilai evaluasi pada pertemuan ini masih di bawah target ketuntasan (75). Mohon pelajari ulang langkah 1–3 lalu kerjakan kembali evaluasi.'
      );
    } else {
      setTeacherCategory('catatan_belajar');
      setTeacherTitle('Pertahankan Prestasi Mumtaz');
      setTeacherMessage(
        'Capaian kehadiran dan nilai evaluasi Anda sangat baik (Mumtaz). Pertahankan ketekunan belajar dan bantu teman sekelas saat diskusi.'
      );
    }
  };

  const getDraftForItem = (item: StudentFeedbackRecord) => {
    return (
      replyDrafts[item.feedbackId] || {
        status: item.status,
        reply: item.reply || '',
      }
    );
  };

  const handleSaveReply = async (item: StudentFeedbackRecord) => {
    const draft = getDraftForItem(item);
    setSavingReplyId(item.feedbackId);
    try {
      await replyToStudentFeedback(item.feedbackId, draft);
    } finally {
      setSavingReplyId(null);
    }
  };

  const handleMarkUnderstood = async (feedbackId: string) => {
    setBusyActionId(feedbackId);
    try {
      await markFeedbackUnderstood(feedbackId);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDelete = async (feedbackId: string) => {
    setBusyActionId(feedbackId);
    try {
      await deleteFeedbackItem(feedbackId);
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className={embeddedInTeacher ? 'space-y-6' : 'space-y-7 max-w-6xl mx-auto pb-12'}>
      {!embeddedInTeacher && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-amber-500/30 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>
                  {isGuru ? 'Pusat Saran & Evaluasi Siswa' : 'Saran & Perbaikan Belajar Siswa'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {isGuru
                  ? 'Beri Masukan & Tanggapi Saran Siswa'
                  : 'Saran, Perbaikan Materi & Arahan Guru'}
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                {isGuru
                  ? 'Kirimkan catatan perbaikan belajar langsung ke akun siswa dan tinjau masukan siswa terkait materi atau evaluasi.'
                  : 'Lihat rekomendasi perbaikan belajar P1–P4, baca catatan pembimbingan dari guru, atau kirimkan saran perbaikan materi dan aplikasi.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {feedbackNotice && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      {/* ==================== STUDENT VIEW ==================== */}
      {!isGuru ? (
        <div className="space-y-6">
          {/* 1. Automatic Study Improvement Recommendations (P1–P4) */}
          <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                  <span>Rekomendasi Perbaikan Belajar (Pertemuan 1–4)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saran fokus belajar otomatis berdasarkan capaian presensi, langkah, dan nilai evaluasi Anda.
                </p>
              </div>
            </div>

            {studyRecommendations.length === 0 ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-emerald-950">
                    Seluruh Pertemuan 1–4 Sudah Tuntas di Atas Target!
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Anda telah mengikuti semua pertemuan dengan nilai evaluasi &ge; 75. Pertahankan prestasi dengan berlatih di menu Game Seru (XP) dan Bedah I&apos;rab.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {studyRecommendations.map((tip) => (
                  <div
                    key={tip.meetingId}
                    className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                      tip.tone === 'amber'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-sky-50/50 border-sky-200'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-slate-900">
                          Pertemuan {tip.meetingNumber} · {tip.maharahLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            tip.tone === 'amber'
                              ? 'bg-amber-200/80 text-amber-950'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {tip.statusTag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{tip.advice}</p>
                    </div>

                    {onOpenMeeting && (
                      <button
                        type="button"
                        onClick={() => onOpenMeeting(tip.meetingId)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <span>{tip.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Teacher Feedback & Guidance Notes for This Student */}
          <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-sky-700" />
                  <span>Catatan Saran &amp; Perbaikan dari Guru</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Arahan belajar dan catatan perbaikan khusus yang dikirimkan guru kelas Anda.
                </p>
              </div>
              <span className="text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-xl tabular-nums">
                {teacherNotesForStudent.filter((n) => n.status !== 'selesai').length} Perlu Dibaca
              </span>
            </div>

            {teacherNotesForStudent.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                {joinedClass
                  ? `Belum ada catatan khusus dari ${joinedClass.teacherName}. Catatan saran guru akan langsung tampil di sini.`
                  : 'Gabung ke Kode Kelas dari guru Anda di halaman Beranda untuk menerima catatan saran pribadi dari guru.'}
              </div>
            ) : (
              <div className="space-y-3">
                {teacherNotesForStudent.map((note) => {
                  const meta = STATUS_META[note.status] || STATUS_META.baru;
                  const isDone = note.status === 'selesai';
                  return (
                    <div
                      key={note.feedbackId}
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        isDone
                          ? 'bg-slate-50/70 border-slate-200'
                          : 'bg-amber-50/40 border-amber-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900">{note.title}</span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                            {MEETING_LABELS[note.meetingId]}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px]">
                            {CATEGORY_LABELS[note.category]}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.className}`}
                        >
                          {meta.studentNoteLabel}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {note.message}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                        <span>
                          Kelas {note.classCode || '-'} · {formatFeedbackTime(note.updatedAt || note.createdAt)}
                        </span>
                        {!isDone && (
                          <button
                            type="button"
                            disabled={busyActionId === note.feedbackId}
                            onClick={() => handleMarkUnderstood(note.feedbackId)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Tandai Sudah Dipahami</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Student Submission Form + History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleStudentSubmit}
              className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <MessageSquarePlus className="w-5 h-5 text-sky-700" />
                  <span>Kirim Saran &amp; Perbaikan</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {joinedClass
                    ? `Masukan Anda akan diteruskan ke guru kelas ${joinedClass.className} (${joinedClass.teacherName}).`
                    : 'Laporkan kesalahan ketik, audio, soal evaluasi, atau usulan fitur belajar.'}
                </p>
              </div>

              {studentFeedbackBanner && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    studentFeedbackBanner.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {studentFeedbackBanner.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kategori Masukan
                  </label>
                  <select
                    value={studentCategory}
                    onChange={(e) => setStudentCategory(e.target.value as FeedbackCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="materi">Materi Buku Ajar</option>
                    <option value="audio_media">Audio &amp; Media Belajar</option>
                    <option value="kuis_evaluasi">Kuis &amp; Evaluasi</option>
                    <option value="perbaikan_nilai">Perbaikan Nilai / Tugas</option>
                    <option value="tampilan_bug">Tampilan &amp; Kendala Teknis</option>
                    <option value="saran_fitur">Usulan Fitur Baru</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bagian / Pertemuan
                  </label>
                  <select
                    value={studentMeeting}
                    onChange={(e) => setStudentMeeting(e.target.value as FeedbackMeetingScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="general">Umum / Aplikasi</option>
                    <option value="p1">Pertemuan 1 (Istima&apos;)</option>
                    <option value="p2">Pertemuan 2 (Kalam)</option>
                    <option value="p3">Pertemuan 3 (Qira&apos;ah)</option>
                    <option value="p4">Pertemuan 4 (Kitabah)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Singkat *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={studentTitle}
                  onChange={(e) => setStudentTitle(e.target.value)}
                  placeholder="Contoh: Harakat kata 'al-Hajj' pada latihan P1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Detail Saran atau Perbaikan *
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={4}
                  value={studentMessage}
                  onChange={(e) => setStudentMessage(e.target.value)}
                  placeholder="Tuliskan saran, bagian materi yang perlu diperjelas, atau kendala yang Anda temui..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submittingStudent}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {submittingStudent ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Saran...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Kirim Saran &amp; Perbaikan</span>
                  </>
                )}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-sky-700" />
                    <span>Riwayat Saran Saya ({studentSubmittedList.length})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pantau status peninjauan dan balasan dari guru kelas Anda.
                  </p>
                </div>
              </div>

              {studentSubmittedList.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                  Belum ada saran yang dikirim. Gunakan formulir di samping untuk menyampaikan masukan atau perbaikan materi.
                </div>
              ) : (
                <div className="space-y-3">
                  {studentSubmittedList.map((item) => {
                    const meta = STATUS_META[item.status] || STATUS_META.baru;
                    return (
                      <div
                        key={item.feedbackId}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900">
                              {item.title}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                              {MEETING_LABELS[item.meetingId]}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px]">
                              {CATEGORY_LABELS[item.category]}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-700 leading-relaxed">{item.message}</p>

                        {item.reply && (
                          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                            <p className="text-[11px] font-bold text-sky-900">
                              Tanggapan {item.repliedBy || 'Guru'}:
                            </p>
                            <p className="text-xs text-sky-950 leading-relaxed">{item.reply}</p>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>{formatFeedbackTime(item.updatedAt || item.createdAt)}</span>
                          <button
                            type="button"
                            disabled={busyActionId === item.feedbackId}
                            onClick={() => handleDelete(item.feedbackId)}
                            className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ==================== TEACHER VIEW ==================== */
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* 1. Teacher -> Student Guidance Form */}
            <form
              onSubmit={handleTeacherSendToStudent}
              className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpenCheck className="w-5 h-5 text-amber-600" />
                  <span>Kirim Saran &amp; Perbaikan ke Siswa</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih murid di kelas aktif {activeClassCode ? `(${activeClassCode})` : ''} untuk memberi arahan belajar atau perbaikan nilai.
                </p>
              </div>

              {teacherFormBanner && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    teacherFormBanner.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {teacherFormBanner.text}
                </div>
              )}

              {/* Quick Templates */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 mr-1">Templat Cepat:</span>
                <button
                  type="button"
                  onClick={() => applyTeacherTemplate('latihan')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                >
                  Latihan Tambahan
                </button>
                <button
                  type="button"
                  onClick={() => applyTeacherTemplate('remedial')}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer"
                >
                  Perbaikan Nilai
                </button>
                <button
                  type="button"
                  onClick={() => applyTeacherTemplate('apresiasi')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold cursor-pointer"
                >
                  Apresiasi Mumtaz
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Siswa Tujuan *
                </label>
                <select
                  value={targetStudentUid}
                  onChange={(e) => setTargetStudentUid(e.target.value)}
                  disabled={classMembers.length === 0}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none disabled:bg-slate-100"
                >
                  {classMembers.length === 0 ? (
                    <option value="">Belum ada siswa di kelas aktif</option>
                  ) : (
                    classMembers.map((m) => (
                      <option key={m.studentUid} value={m.studentUid}>
                        {m.displayName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
                  <select
                    value={teacherCategory}
                    onChange={(e) => setTeacherCategory(e.target.value as FeedbackCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="catatan_belajar">Catatan Belajar</option>
                    <option value="perbaikan_nilai">Perbaikan Nilai / Tugas</option>
                    <option value="materi">Pendalaman Materi</option>
                    <option value="kuis_evaluasi">Kuis &amp; Evaluasi</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pertemuan</label>
                  <select
                    value={teacherMeeting}
                    onChange={(e) => setTeacherMeeting(e.target.value as FeedbackMeetingScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="general">Umum (P1–P4)</option>
                    <option value="p1">Pertemuan 1 (Istima&apos;)</option>
                    <option value="p2">Pertemuan 2 (Kalam)</option>
                    <option value="p3">Pertemuan 3 (Qira&apos;ah)</option>
                    <option value="p4">Pertemuan 4 (Kitabah)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Arahan *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={teacherTitle}
                  onChange={(e) => setTeacherTitle(e.target.value)}
                  placeholder="Contoh: Tingkatkan latihan Kalam Pertemuan 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Isi Saran &amp; Perbaikan *
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={4}
                  value={teacherMessage}
                  onChange={(e) => setTeacherMessage(e.target.value)}
                  placeholder="Tuliskan arahan belajar atau langkah perbaikan yang harus dilakukan siswa..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submittingTeacher || classMembers.length === 0}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {submittingTeacher ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Catatan...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Kirim Catatan ke Siswa</span>
                  </>
                )}
              </button>
            </form>

            {/* 2. Incoming Student Suggestions Inbox */}
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Inbox className="w-5 h-5 text-sky-700" />
                    <span>Saran &amp; Masukan dari Siswa ({studentSubmittedList.length})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tinjau laporan materi/aplikasi dari siswa lalu kirim tanggapan.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'baru', label: 'Baru' },
                      { id: 'ditinjau', label: 'Ditinjau' },
                      { id: 'selesai', label: 'Selesai' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTeacherInboxFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        teacherInboxFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTeacherInbox.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                  Belum ada saran atau laporan perbaikan dari siswa pada kategori ini.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredTeacherInbox.map((item) => {
                    const meta = STATUS_META[item.status] || STATUS_META.baru;
                    const draft = getDraftForItem(item);
                    return (
                      <div
                        key={item.feedbackId}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-extrabold text-sky-900">{item.studentName}</span>
                            {item.classCode && (
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 font-bold">
                                {item.classCode}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                              {MEETING_LABELS[item.meetingId]}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px]">
                              {CATEGORY_LABELS[item.category]}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div>
                          <p className="font-bold text-xs sm:text-sm text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                            {item.message}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-200/80 space-y-2">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <select
                              aria-label="Status tindak lanjut"
                              value={draft.status}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.feedbackId]: {
                                    ...draft,
                                    status: e.target.value as FeedbackStatus,
                                  },
                                }))
                              }
                              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-sky-600 focus:outline-none"
                            >
                              <option value="baru">Baru</option>
                              <option value="ditinjau">Ditinjau</option>
                              <option value="selesai">Selesai</option>
                            </select>

                            <input
                              type="text"
                              maxLength={1500}
                              value={draft.reply}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.feedbackId]: {
                                    ...draft,
                                    reply: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Tulis balasan untuk siswa..."
                              className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                            />

                            <button
                              type="button"
                              disabled={savingReplyId === item.feedbackId}
                              onClick={() => handleSaveReply(item)}
                              className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                            >
                              {savingReplyId === item.feedbackId ? 'Menyimpan...' : 'Simpan'}
                            </button>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>{formatFeedbackTime(item.updatedAt || item.createdAt)}</span>
                            <button
                              type="button"
                              disabled={busyActionId === item.feedbackId}
                              onClick={() => handleDelete(item.feedbackId)}
                              className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 3. Sent Teacher-to-Student Guidance History */}
          {teacherNotesForStudent.length > 0 && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Riwayat Catatan Guru ke Siswa ({teacherNotesForStudent.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {teacherNotesForStudent.map((note) => {
                  const isDone = note.status === 'selesai';
                  return (
                    <div
                      key={note.feedbackId}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-sky-900">{note.studentName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            isDone
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {isDone ? 'Sudah Dipahami Siswa' : 'Menunggu Dibaca'}
                        </span>
                      </div>
                      <p className="font-bold text-xs text-slate-900">
                        {note.title} ·{' '}
                        <span className="font-normal text-slate-500">
                          {MEETING_LABELS[note.meetingId]}
                        </span>
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">{note.message}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span>{formatFeedbackTime(note.updatedAt || note.createdAt)}</span>
                        <button
                          type="button"
                          disabled={busyActionId === note.feedbackId}
                          onClick={() => handleDelete(note.feedbackId)}
                          className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
