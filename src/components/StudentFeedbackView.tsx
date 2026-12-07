import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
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
  Clock,
  AlertCircle,
  Trash2,
  GraduationCap,
  BookOpenCheck,
  Loader2,
  Inbox,
  Check,
  Star,
  Eye,
} from 'lucide-react';

interface StudentFeedbackViewProps {
  onOpenMeeting?: (meetingId: PertemuanId) => void;
  embeddedInTeacher?: boolean;
  preselectedStudentUid?: string;
  onClearPreselectedStudent?: () => void;
}

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  tampilan_bug: 'Tampilan & Navigasi / Bug',
  saran_fitur: 'Usulan Fitur Baru',
  materi: 'Materi & Teks Arab',
  audio_media: 'Audio, Gambar & Video',
  kuis_evaluasi: 'Kuis, Game & Evaluasi',
  perbaikan_nilai: 'Kendala Nilai / Tugas',
  catatan_belajar: 'Catatan Belajar',
};

const MEETING_LABELS: Record<FeedbackMeetingScope, string> = {
  general: 'Seluruh Web / Umum',
  p1: "Pertemuan 1 (Istima')",
  p2: 'Pertemuan 2 (Kalam)',
  p3: "Pertemuan 3 (Qira'ah)",
  p4: 'Pertemuan 4 (Kitabah)',
};

const RATING_LABELS: Record<number, string> = {
  1: 'Sangat Perlu Perbaikan',
  2: 'Kurang Memuaskan',
  3: 'Cukup Baik',
  4: 'Baik',
  5: 'Sangat Baik',
};

const STATUS_META: Record<
  FeedbackStatus,
  { label: string; className: string; studentNoteLabel: string }
> = {
  baru: {
    label: 'Baru Masuk',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
    studentNoteLabel: 'Perlu Dibaca',
  },
  ditinjau: {
    label: 'Sedang Ditinjau',
    className: 'bg-sky-50 text-sky-900 border-sky-200',
    studentNoteLabel: 'Ditinjau',
  },
  selesai: {
    label: 'Sudah Diperbaiki',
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

const StarDisplay: React.FC<{ value: number }> = ({ value }) => {
  if (!value || value < 1) return null;
  return (
    <span
      className="inline-flex items-center gap-0.5 text-amber-500"
      title={`Penilaian web: ${value}/5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`w-3.5 h-3.5 ${
            star <= value ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
          }`}
        />
      ))}
    </span>
  );
};

export const StudentFeedbackView: React.FC<StudentFeedbackViewProps> = ({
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
    feedbackList,
    feedbackNotice,
    submitStudentFeedback,
    submitTeacherFeedbackForStudent,
    replyToStudentFeedback,
    markFeedbackUnderstood,
    deleteFeedbackItem,
  } = useAuth();

  const isGuru = userProfile?.role === 'guru' && !isStudentPreview;
  const isObserver = userProfile?.role === 'observer' && !isStudentPreview;

  // Student Web Feedback & Critique form state
  const [studentRating, setStudentRating] = useState<number>(5);
  const [studentCategory, setStudentCategory] = useState<FeedbackCategory>('saran_fitur');
  const [studentMeeting, setStudentMeeting] = useState<FeedbackMeetingScope>('general');
  const [studentTitle, setStudentTitle] = useState<string>('');
  const [studentMessage, setStudentMessage] = useState<string>('');
  const [submittingStudent, setSubmittingStudent] = useState<boolean>(false);
  const [studentFeedbackBanner, setStudentFeedbackBanner] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Teacher sub-view toggle: web feedback inbox vs sending student guidance
  const [teacherModeTab, setTeacherModeTab] = useState<'web_inbox' | 'send_note'>('web_inbox');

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

  // Automatically switch to 'send_note' if teacher clicked "Saran" on a student row
  useEffect(() => {
    if (preselectedStudentUid) {
      setTargetStudentUid(preselectedStudentUid);
      setTeacherModeTab('send_note');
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

  const webFeedbackStats = useMemo(() => {
    const total = studentSubmittedList.length;
    const rated = studentSubmittedList.filter((f) => typeof f.rating === 'number' && f.rating >= 1);
    const avg =
      rated.length > 0
        ? (rated.reduce((acc, cur) => acc + cur.rating, 0) / rated.length).toFixed(1)
        : '-';
    const done = studentSubmittedList.filter((f) => f.status === 'selesai').length;
    return { total, avg, done };
  }, [studentSubmittedList]);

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
        rating: studentRating,
      });
      if (res.ok) {
        setStudentTitle('');
        setStudentMessage('');
        setStudentRating(5);
        setStudentFeedbackBanner({
          type: 'ok',
          text: 'Terima kasih! Saran & kritik Anda untuk pengembangan web Al-Bayan berhasil dikirim.',
        });
      } else {
        setStudentFeedbackBanner({
          type: 'err',
          text: res.error || 'Gagal mengirim saran & kritik.',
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
          text: `Catatan arahan belajar berhasil dikirim ke ${chosen.displayName}.`,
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
    <div className={embeddedInTeacher ? 'space-y-5' : 'space-y-7 max-w-6xl mx-auto pb-12'}>
      {!embeddedInTeacher && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-amber-500/30 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>
                  {isGuru || isObserver
                    ? 'Kotak Saran & Kritik Web'
                    : 'Kotak Saran & Kritik Pengembangan Web'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {isGuru || isObserver
                  ? 'Saran & Kritik Siswa untuk Perkembangan Web'
                  : 'Beri Saran & Kritik untuk Web Al-Bayan'}
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                {isGuru || isObserver
                  ? 'Pantau penilaian, kritik membangun, laporan kendala, dan usulan fitur dari siswa untuk pengembangan web pembelajaran Al-Bayan.'
                  : 'Suara Anda membantu kami menyempurnakan web Al-Bayan. Sampaikan saran fitur baru, kritik tampilan, perbaikan materi, atau kendala yang Anda temui.'}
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

      {/* ==================== STUDENT VIEW: WEB FEEDBACK & CRITIQUE ==================== */}
      {!isGuru && !isObserver ? (
        <div className="space-y-6">
          {/* Primary Section: Submit Website Critique/Suggestion + My Submission History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleStudentSubmit}
              className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <MessageSquarePlus className="w-5 h-5 text-sky-700" />
                  <span>Tulis Saran &amp; Kritik Web</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukan Anda membantu tim pengembang &amp; guru menyempurnakan aplikasi ini.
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

              {/* Interactive 1-5 Star Rating for Website Experience */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">Penilaian Pengalaman Web</span>
                  <span className="font-bold text-amber-700 tabular-nums">
                    {studentRating}/5 · {RATING_LABELS[studentRating]}
                  </span>
                </div>
                <div className="flex items-center gap-1.5" role="group" aria-label="Beri rating 1 sampai 5 bintang">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setStudentRating(star)}
                      title={`${star} Bintang — ${RATING_LABELS[star]}`}
                      className="p-1.5 rounded-lg hover:bg-amber-100/70 transition-colors cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= studentRating
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Aspek yang Dikomentari
                  </label>
                  <select
                    value={studentCategory}
                    onChange={(e) => setStudentCategory(e.target.value as FeedbackCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="saran_fitur">Usulan Fitur Baru</option>
                    <option value="tampilan_bug">Tampilan &amp; Navigasi / Bug</option>
                    <option value="materi">Materi &amp; Teks Arab</option>
                    <option value="audio_media">Audio, Gambar &amp; Video</option>
                    <option value="kuis_evaluasi">Kuis, Game &amp; Evaluasi</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Halaman / Bagian Web
                  </label>
                  <select
                    value={studentMeeting}
                    onChange={(e) => setStudentMeeting(e.target.value as FeedbackMeetingScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="general">Seluruh Web / Umum</option>
                    <option value="p1">Pertemuan 1 (Istima&apos;)</option>
                    <option value="p2">Pertemuan 2 (Kalam)</option>
                    <option value="p3">Pertemuan 3 (Qira&apos;ah)</option>
                    <option value="p4">Pertemuan 4 (Kitabah)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Saran / Kritik *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={studentTitle}
                  onChange={(e) => setStudentTitle(e.target.value)}
                  placeholder="Contoh: Tambahkan mode gelap atau perjelas audio mufrodat"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Saran &amp; Kritik Membangun *
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={4}
                  value={studentMessage}
                  onChange={(e) => setStudentMessage(e.target.value)}
                  placeholder="Tuliskan kritik, bagian yang sulit digunakan, kendala teknis, atau ide pengembangan agar web Al-Bayan makin nyaman dipakai..."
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
                    <span>Mengirim Saran &amp; Kritik...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Kirim Saran &amp; Kritik</span>
                  </>
                )}
              </button>

              {joinedClass && (
                <p className="text-[11px] text-slate-500 text-center">
                  Terhubung dengan kelas {joinedClass.className} ({joinedClass.classCode})
                </p>
              )}
            </form>

            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-sky-700" />
                    <span>Riwayat Saran &amp; Kritik Saya ({studentSubmittedList.length})</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pantau status perbaikan dan tanggapan terhadap masukan yang telah Anda kirim.
                  </p>
                </div>
              </div>

              {studentSubmittedList.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500 space-y-1">
                  <p className="font-semibold text-slate-700">Belum ada saran atau kritik terkirim.</p>
                  <p>
                    Gunakan formulir di samping untuk memberi penilaian, kritik, maupun ide fitur baru untuk perkembangan web ini.
                  </p>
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
                            <StarDisplay value={item.rating} />
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                            {MEETING_LABELS[item.meetingId]}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {item.message}
                        </p>

                        {item.reply && (
                          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                            <p className="text-[11px] font-bold text-sky-900">
                              Tanggapan {item.repliedBy || 'Pengembang / Guru'}:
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

          {/* Secondary Section: Teacher Guidance Notes (shown when teacher sent any notes) */}
          {teacherNotesForStudent.length > 0 && (
            <section className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-sky-700" />
                    <span>Catatan Pembimbingan dari Guru</span>
                  </h2>
                </div>
                <span className="text-xs font-bold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-xl tabular-nums">
                  {teacherNotesForStudent.filter((n) => n.status !== 'selesai').length} Perlu Dibaca
                </span>
              </div>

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
            </section>
          )}
        </div>
      ) : (
        /* ==================== TEACHER / OBSERVER VIEW ==================== */
        <div className="space-y-5">
          {/* Sub-tab Switcher: Student Web Feedback Inbox vs Send Note to Student */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => setTeacherModeTab('web_inbox')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  isObserver || teacherModeTab === 'web_inbox'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kotak Saran &amp; Kritik Web ({studentSubmittedList.length})
              </button>
              {!isObserver && (
                <button
                  type="button"
                  onClick={() => setTeacherModeTab('send_note')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    teacherModeTab === 'send_note'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kirim Catatan Belajar ke Siswa
                </button>
              )}
            </div>

            {isObserver && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                <Eye className="w-3.5 h-3.5 text-emerald-700" />
                <span>Mode Pengamat (Hanya Lihat)</span>
              </div>
            )}
          </div>

          {isObserver || teacherModeTab === 'web_inbox' ? (
            <div className="space-y-4">
              {/* 3-Metric Web Feedback Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
                <div className="p-4 rounded-2xl bg-white border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500">Total Saran &amp; Kritik Web</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                    {webFeedbackStats.total} Masukan
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500">Rata-Rata Rating Web</p>
                  <p className="font-display text-2xl font-extrabold text-amber-600 mt-1">
                    {webFeedbackStats.avg} / 5.0
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200">
                  <p className="text-xs font-semibold text-slate-500">Sudah Diperbaiki</p>
                  <p className="font-display text-2xl font-extrabold text-emerald-700 mt-1">
                    {webFeedbackStats.done} / {webFeedbackStats.total}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Inbox className="w-5 h-5 text-sky-700" />
                      <span>Masukan Siswa untuk Perbaikan &amp; Perkembangan Web</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tinjau rating, kritik, laporan kendala, atau usulan fitur baru dari seluruh siswa dan kirimkan tanggapan.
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
                    Belum ada saran atau kritik pengembangan web dari siswa pada filter ini.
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
                              <StarDisplay value={item.rating} />
                              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                                {CATEGORY_LABELS[item.category]}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px]">
                                {MEETING_LABELS[item.meetingId]}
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
                            <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                              {item.message}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-slate-200/80 space-y-2">
                            {isObserver ? (
                              <>
                                {item.reply && (
                                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                                    <p className="text-[11px] font-bold text-sky-900">
                                      Tanggapan {item.repliedBy || 'Guru Pengampu'}:
                                    </p>
                                    <p className="text-xs text-sky-950 leading-relaxed">{item.reply}</p>
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                  <span>{formatFeedbackTime(item.updatedAt || item.createdAt)}</span>
                                  <span className="font-semibold text-emerald-700">Hanya Lihat</span>
                                </div>
                              </>
                            ) : (
                              <>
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
                                    <option value="baru">Baru Masuk</option>
                                    <option value="ditinjau">Sedang Ditinjau</option>
                                    <option value="selesai">Sudah Diperbaiki</option>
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
                                    placeholder="Tulis balasan / tindak lanjut untuk siswa..."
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
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleTeacherSendToStudent}
                className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
              >
                <div>
                  <h3 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <BookOpenCheck className="w-5 h-5 text-amber-600" />
                    <span>Kirim Catatan Belajar ke Siswa</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih murid di kelas aktif {activeClassCode ? `(${activeClassCode})` : ''} untuk memberi arahan belajar pribadi.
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
                      <option value="perbaikan_nilai">Kendala Nilai / Tugas</option>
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
                      <option value="general">Seluruh Web / Umum</option>
                      <option value="p1">Pertemuan 1 (Istima&apos;)</option>
                      <option value="p2">Pertemuan 2 (Kalam)</option>
                      <option value="p3">Pertemuan 3 (Qira&apos;ah)</option>
                      <option value="p4">Pertemuan 4 (Kitabah)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Judul Catatan *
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
                    Isi Arahan *
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={1500}
                    rows={4}
                    value={teacherMessage}
                    onChange={(e) => setTeacherMessage(e.target.value)}
                    placeholder="Tuliskan arahan belajar untuk siswa..."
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

              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Riwayat Catatan Guru ke Siswa ({teacherNotesForStudent.length})
                </h3>
                {teacherNotesForStudent.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    Belum ada catatan belajar yang dikirimkan ke siswa.
                  </div>
                ) : (
                  <div className="space-y-3">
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
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
