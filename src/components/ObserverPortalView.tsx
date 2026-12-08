import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAuth, parseObserverInviteInput } from '../context/AuthContext';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import {
  ClassMemberRecord,
  FeedbackMeetingScope,
  ObserverNoteAspect,
  ObserverNoteStatus,
  PertemuanId,
} from '../types';
import { ClassPerformanceSummary } from './ClassPerformanceSummary';
import { StudentFeedbackView } from './StudentFeedbackView';
import { GMeetDocsSection } from './GMeetDocsSection';
import {
  Eye,
  GraduationCap,
  MonitorPlay,
  Pencil,
  KeyRound,
  Users,
  FileDown,
  Download,
  Printer,
  Search,
  CheckCircle2,
  Star,
  Send,
  Loader2,
  Trash2,
  MessageSquarePlus,
  BookOpenCheck,
  AlertCircle,
  LogOut,
  Plus,
} from 'lucide-react';

interface ObserverPortalViewProps {
  onOpenMeeting: (meetingId: PertemuanId) => void;
  onOpenPresentation: (meetingId: PertemuanId, startSlide?: number) => void;
  onOpenProfile?: () => void;
}

const ASPECT_LABELS: Record<ObserverNoteAspect, string> = {
  pembelajaran: 'Alur & Strategi Pembelajaran',
  media_teknologi: 'Media & Teknologi Web',
  materi_arab: 'Materi & Bahasa Arab',
  evaluasi: 'Kuis & Evaluasi Hasil Belajar',
  umum: 'Pengamatan Umum Perkuliahan',
};

const MEETING_LABELS: Record<FeedbackMeetingScope, string> = {
  general: 'Seluruh Aplikasi / Umum',
  p1: "Pertemuan 1 (Istima')",
  p2: 'Pertemuan 2 (Kalam)',
  p3: "Pertemuan 3 (Qira'ah)",
  p4: 'Pertemuan 4 (Kitabah)',
};

const NOTE_STATUS_META: Record<ObserverNoteStatus, { label: string; className: string }> = {
  baru: {
    label: 'Menunggu Dibaca Guru',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  dibaca: {
    label: 'Sudah Dibaca Guru',
    className: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  ditindaklanjuti: {
    label: 'Ditindaklanjuti',
    className: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
};

function formatDateId(val: unknown): string {
  if (!val) return 'Baru saja';
  try {
    let date: Date | null = null;
    if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as any).toDate === 'function') {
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

export const ObserverPortalView: React.FC<ObserverPortalViewProps> = ({
  onOpenMeeting,
  onOpenPresentation,
  onOpenProfile,
}) => {
  const {
    currentUser,
    userProfile,
    setStudentPreview,
    observedClasses,
    activeObservedClassCode,
    setActiveObservedClass,
    observedClassMembers,
    observerNotes,
    observerNotice,
    pendingObserverInvite,
    joinClassAsObserver,
    leaveObservedClass,
    submitObserverNote,
    deleteObserverNote,
  } = useAuth();

  const [showJoinForm, setShowJoinForm] = useState<boolean>(false);
  const [combinedInviteInput, setCombinedInviteInput] = useState<string>(pendingObserverInvite || '');
  const [manualClassCode, setManualClassCode] = useState<string>('');
  const [manualInvitePin, setManualInvitePin] = useState<string>('');
  const [joining, setJoining] = useState<boolean>(false);
  const [joinBanner, setJoinBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedPdfMeeting, setSelectedPdfMeeting] = useState<'all' | PertemuanId>('all');

  // Observer supervision note form
  const [noteRating, setNoteRating] = useState<number>(5);
  const [noteAspect, setNoteAspect] = useState<ObserverNoteAspect>('media_teknologi');
  const [noteMeeting, setNoteMeeting] = useState<FeedbackMeetingScope>('general');
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteBody, setNoteBody] = useState<string>('');
  const [submittingNote, setSubmittingNote] = useState<boolean>(false);
  const [noteBanner, setNoteBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (pendingObserverInvite) {
      setCombinedInviteInput(pendingObserverInvite);
    }
  }, [pendingObserverInvite]);

  const activeObservedClass =
    observedClasses.find((c) => c.classCode === activeObservedClassCode) || null;

  const filteredMembers = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return observedClassMembers;
    return observedClassMembers.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [observedClassMembers, studentSearch]);

  const classStats = useMemo(() => {
    const total = observedClassMembers.length;
    if (total === 0) return { total: 0, attendancePct: 0, avgScore: 0 };
    let attendedSlots = 0;
    let totalScore = 0;
    let scoredSlots = 0;
    const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
    observedClassMembers.forEach((m) => {
      keys.forEach((k) => {
        if (m.attendance?.[k]) attendedSlots++;
        const s = m.scores?.[k];
        if (typeof s === 'number') {
          totalScore += s;
          scoredSlots++;
        }
      });
    });
    return {
      total,
      attendancePct: Math.round((attendedSlots / (total * 4)) * 100),
      avgScore: scoredSlots > 0 ? Math.round(totalScore / scoredSlots) : 0,
    };
  }, [observedClassMembers]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinBanner(null);

    let classCode = manualClassCode.trim().toUpperCase();
    let inviteCode = manualInvitePin.trim().toUpperCase();
    if (combinedInviteInput.trim()) {
      const parsed = parseObserverInviteInput(combinedInviteInput);
      if (parsed) {
        classCode = parsed.classCode;
        inviteCode = parsed.inviteCode;
      }
    }

    if (!classCode || !inviteCode) {
      setJoinBanner({
        type: 'err',
        text: 'Masukkan kode undangan gabungan (contoh: HAJ401-FERY26) atau isi Kode Kelas dan PIN Pengamat.',
      });
      return;
    }

    setJoining(true);
    try {
      const res = await joinClassAsObserver({ classCode, inviteCode });
      if (res.ok) {
        setJoinBanner({
          type: 'ok',
          text: `Berhasil terhubung sebagai Observer pada kelas "${res.className || classCode}".`,
        });
        setCombinedInviteInput('');
        setManualClassCode('');
        setManualInvitePin('');
        setShowJoinForm(false);
      } else {
        setJoinBanner({
          type: 'err',
          text: res.error || 'Gagal bergabung sebagai observer kelas.',
        });
      }
    } finally {
      setJoining(false);
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeObservedClassCode) return;
    setNoteBanner(null);
    setSubmittingNote(true);
    try {
      const res = await submitObserverNote({
        classCode: activeObservedClassCode,
        aspect: noteAspect,
        meetingId: noteMeeting,
        title: noteTitle,
        note: noteBody,
        rating: noteRating,
      });
      if (res.ok) {
        setNoteTitle('');
        setNoteBody('');
        setNoteRating(5);
        setNoteBanner({
          type: 'ok',
          text: 'Catatan pengamatan dosen berhasil dikirim ke Dashboard Guru.',
        });
      } else {
        setNoteBanner({
          type: 'err',
          text: res.error || 'Gagal menyimpan catatan pengamatan.',
        });
      }
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleExportCSV = () => {
    if (observedClassMembers.length === 0) return;
    const headers = [
      'Nama Murid',
      'Kode Kelas',
      'Hadir P1',
      'Nilai P1',
      'Hadir P2',
      'Nilai P2',
      'Hadir P3',
      'Nilai P3',
      'Hadir P4',
      'Nilai P4',
      'Rata-Rata',
      'Pertemuan Tuntas',
    ];
    const rows = observedClassMembers.map((m) => {
      const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
      const vals = keys.map((k) => m.scores?.[k]).filter((v): v is number => typeof v === 'number');
      const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
      const doneCount = keys.filter((k) => m.completedSessions?.[k]).length;
      return [
        `"${m.displayName.replace(/"/g, '""')}"`,
        m.classCode,
        m.attendance?.p1 ? 'Hadir' : 'Belum',
        m.scores?.p1 ?? '-',
        m.attendance?.p2 ? 'Hadir' : 'Belum',
        m.scores?.p2 ?? '-',
        m.attendance?.p3 ? 'Hadir' : 'Belum',
        m.scores?.p3 ?? '-',
        m.attendance?.p4 ? 'Hadir' : 'Belum',
        m.scores?.p4 ?? '-',
        avg,
        `${doneCount}/4`,
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Observasi_AlBayan_${activeObservedClassCode || 'Kelas'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMeetingPDF = (meetingId: PertemuanId) => {
    const meeting = MEETINGS_CURRICULUM.find((m) => m.id === meetingId) || MEETINGS_CURRICULUM[0];
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const todayStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    doc.setFillColor(7, 23, 43);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(251, 191, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('AL-BAYAN • LAPORAN OBSERVASI PERKULIAHAN BAHASA ARAB', 14, 11);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text(`Rekap Kehadiran & Nilai — Pertemuan ${meeting.meetingNumber}`, 14, 19);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(186, 230, 253);
    doc.text(
      `Mata Kuliah: ${activeObservedClass?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'}`,
      14,
      25.5
    );

    doc.setTextColor(15, 23, 42);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, 36, pageWidth - 28, 24, 2, 2, 'FD');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Kelas:', 18, 43);
    doc.text('Kode Kelas:', 18, 49.5);
    doc.text('Guru Praktikan:', 18, 56);

    doc.setFont('helvetica', 'normal');
    doc.text(activeObservedClass?.className || '-', 46, 43);
    doc.text(activeObservedClassCode || '-', 46, 49.5);
    doc.text(activeObservedClass?.teacherName || '-', 46, 56);

    const rightColLabelX = pageWidth / 2 + 2;
    const rightColValX = pageWidth / 2 + 34;
    doc.setFont('helvetica', 'bold');
    doc.text('Dosen Pengampu:', rightColLabelX, 43);
    doc.text('Materi:', rightColLabelX, 49.5);
    doc.text('Tanggal Laporan:', rightColLabelX, 56);

    doc.setFont('helvetica', 'normal');
    doc.text(
      activeObservedClass?.lecturerName ||
        userProfile?.displayName ||
        'Moh. Fery Fauzi, S.Pd., M.Pd.I.',
      rightColValX,
      43
    );
    doc.text(meeting.maharahLabel, rightColValX, 49.5);
    doc.text(todayStr, rightColValX, 56);

    const getPredikat = (score: number | null | undefined) => {
      if (typeof score !== 'number') return '-';
      if (score >= 85) return 'Mumtaz';
      if (score >= 75) return 'Jayyid Jiddan';
      if (score >= 60) return 'Jayyid';
      return 'Perlu Bimbingan';
    };

    const tableBody =
      observedClassMembers.length > 0
        ? observedClassMembers.map((member, idx) => {
            const attended = member.attendance?.[meetingId];
            const stepsDone = member.completedSteps?.[meetingId]?.length || 0;
            const score = member.scores?.[meetingId];
            const isDone = member.completedSessions?.[meetingId];
            return [
              String(idx + 1),
              member.displayName,
              attended ? 'Hadir' : 'Belum Hadir',
              `${stepsDone}/4 Langkah`,
              typeof score === 'number' ? String(score) : '-',
              isDone ? 'Tuntas' : 'Proses',
              getPredikat(score),
            ];
          })
        : [['-', 'Belum ada murid yang bergabung ke kelas ini.', '-', '-', '-', '-', '-']];

    autoTable(doc, {
      startY: 66,
      head: [['No', 'Nama Murid', 'Kehadiran', 'Progres Langkah', 'Nilai Evaluasi', 'Status', 'Predikat']],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [12, 74, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center',
      },
      styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Al-Bayan • Observasi Mata Kuliah Pembelajaran Bahasa Arab Berbasis Online`,
        14,
        pageHeight - 10
      );
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 36, pageHeight - 10);
    }

    doc.save(`Observasi_P${meeting.meetingNumber}_${activeObservedClassCode || 'Kelas'}.pdf`);
  };

  const handleExportAllMeetingsPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const todayStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    doc.setFillColor(7, 23, 43);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(251, 191, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('AL-BAYAN • LAPORAN OBSERVASI PEMBELAJARAN BAHASA ARAB BERBASIS ONLINE', 14, 11);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text('Rekap Lengkap Kehadiran & Nilai — Semua Pertemuan (P1–P4)', 14, 19);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(186, 230, 253);
    doc.text(
      `Dosen Pengampu: ${activeObservedClass?.lecturerName || userProfile?.displayName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'}`,
      14,
      25.5
    );

    const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
    const getPredikat = (score: number | null | undefined) => {
      if (typeof score !== 'number') return '-';
      if (score >= 85) return 'Mumtaz';
      if (score >= 75) return 'Jayyid Jiddan';
      if (score >= 60) return 'Jayyid';
      return 'Perlu Bimbingan';
    };

    const formatCell = (member: ClassMemberRecord, mId: PertemuanId) => {
      const attended = member.attendance?.[mId];
      const score = member.scores?.[mId];
      const stepsDone = member.completedSteps?.[mId]?.length || 0;
      const isDone = member.completedSessions?.[mId];
      return `${attended ? 'Hadir' : 'Belum'} | Nilai: ${typeof score === 'number' ? score : '-'}\n${stepsDone}/4 Lgk • ${isDone ? 'Tuntas' : 'Proses'}`;
    };

    const tableBody =
      observedClassMembers.length > 0
        ? observedClassMembers.map((member, idx) => {
            const scoreVals = keys
              .map((k) => member.scores?.[k])
              .filter((v): v is number => typeof v === 'number');
            const avg =
              scoreVals.length > 0
                ? Math.round(scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length)
                : null;
            const doneCount = keys.filter((k) => member.completedSessions?.[k]).length;
            return [
              String(idx + 1),
              member.displayName,
              formatCell(member, 'p1'),
              formatCell(member, 'p2'),
              formatCell(member, 'p3'),
              formatCell(member, 'p4'),
              avg !== null ? String(avg) : '-',
              `${doneCount}/4`,
              getPredikat(avg),
            ];
          })
        : [['-', 'Belum ada murid yang bergabung ke kelas ini.', '-', '-', '-', '-', '-', '-', '-']];

    autoTable(doc, {
      startY: 36,
      head: [
        ['No', 'Nama Murid', "P1 (Istima')", 'P2 (Kalam)', "P3 (Qira'ah)", 'P4 (Kitabah)', 'Rata2', 'Tuntas', 'Predikat'],
      ],
      body: tableBody,
      theme: 'grid',
      headStyles: {
        fillColor: [12, 74, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center',
      },
      styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59], valign: 'middle' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Dicetak pada ${todayStr} • Mode Pengamat (Observer) Al-Bayan`, 14, pageHeight - 9);
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 36, pageHeight - 9);
    }

    doc.save(`Observasi_Semua_Pertemuan_${activeObservedClassCode || 'Kelas'}.pdf`);
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-emerald-400/35 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/35">
              <Eye className="w-3.5 h-3.5" />
              <span>
                Portal Dosen Pengampu / Observer (Read-Only) •{' '}
                {activeObservedClass?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ahlan wa Sahlan, {userProfile?.displayName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Pantau pelaksanaan pembelajaran, progres kehadiran &amp; nilai siswa Pertemuan 1–4, serta berikan catatan supervisi langsung kepada tim pengajar tanpa risiko mengubah data siswa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-200 border border-emerald-400/30 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah Profil</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenPresentation('p1', 0)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-2 transition-colors cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4" />
              <span>Lihat Slide Proyektor</span>
            </button>

            <button
              type="button"
              onClick={() => setStudentPreview(true)}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-emerald-300" />
              <span>Pratinjau Mode Siswa</span>
            </button>
          </div>
        </div>
      </div>

      {observerNotice && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{observerNotice}</span>
        </div>
      )}

      {/* ==================== 1. JOIN / PILIH KELAS YANG DIAMATI ==================== */}
      <section className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-700" />
              <span>Kelas yang Diamati ({observedClasses.length})</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masukkan Kode Undangan Pengamat dari mahasiswa/guru pengampu untuk mulai mengamati kelas secara real-time.
            </p>
          </div>

          {observedClasses.length > 0 && (
            <button
              type="button"
              onClick={() => setShowJoinForm((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showJoinForm ? 'Tutup Form Tambah Kelas' : 'Amati Kelas Lain'}</span>
            </button>
          )}
        </div>

        {(observedClasses.length === 0 || showJoinForm) && (
          <form
            onSubmit={handleJoinSubmit}
            className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
          >
            {joinBanner && (
              <div
                className={`p-3 rounded-xl border text-xs font-medium ${
                  joinBanner.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {joinBanner.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Kode Undangan Gabungan (Opsional)
                </label>
                <input
                  type="text"
                  value={combinedInviteInput}
                  onChange={(e) => setCombinedInviteInput(e.target.value.toUpperCase())}
                  placeholder="Contoh: HAJ401-FERY26"
                  maxLength={25}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 text-center text-[11px] font-bold text-slate-400 py-2">
                ATAU ISI TERPISAH
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-slate-700">Kode Kelas</label>
                <input
                  type="text"
                  value={manualClassCode}
                  onChange={(e) =>
                    setManualClassCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="HAJ401"
                  maxLength={10}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="block text-xs font-bold text-slate-700">PIN Pengamat</label>
                <input
                  type="text"
                  value={manualInvitePin}
                  onChange={(e) =>
                    setManualInvitePin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="FERY26"
                  maxLength={12}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={joining}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {joining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menghubungkan ke Kelas...</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  <span>Masuk sebagai Observer Kelas</span>
                </>
              )}
            </button>
          </form>
        )}

        {observedClasses.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {observedClasses.map((cls) => {
              const isActive = cls.classCode === activeObservedClassCode;
              return (
                <div
                  key={cls.classCode}
                  className={`p-4 rounded-2xl border transition-colors ${
                    isActive
                      ? 'bg-[#07172b] text-white border-emerald-400/70'
                      : 'bg-slate-50 text-slate-800 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveObservedClass(cls.classCode)}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm">{cls.className}</span>
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            isActive
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {cls.classCode}
                        </span>
                      </div>
                      <p className={`text-xs mt-1 ${isActive ? 'text-sky-200' : 'text-slate-600'}`}>
                        Guru/Pengajar: <strong>{cls.teacherName}</strong>
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          isActive ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {cls.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => leaveObservedClass(cls.classCode)}
                      title="Berhenti mengamati kelas ini"
                      className={`p-1.5 rounded-lg text-xs cursor-pointer ${
                        isActive
                          ? 'text-slate-300 hover:text-rose-300 hover:bg-white/10'
                          : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== 2. REKAP KEHADIRAN & NILAI (READ-ONLY) ==================== */}
      {activeObservedClass && (
        <>
          <section className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-sky-700" />
                  <span>
                    Rekap Kehadiran &amp; Nilai Siswa — {activeObservedClass.className} (
                    {activeObservedClass.classCode})
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tampilan <strong>Mode Pengamat (Read-Only)</strong>. Guru pengajar:{' '}
                  <strong>{activeObservedClass.teacherName}</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl p-1">
                  <select
                    aria-label="Pilih pertemuan untuk ekspor PDF"
                    value={selectedPdfMeeting}
                    onChange={(e) => setSelectedPdfMeeting(e.target.value as 'all' | PertemuanId)}
                    className="bg-transparent text-xs font-bold text-slate-800 px-2 py-1 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua Pertemuan (P1–P4)</option>
                    {MEETINGS_CURRICULUM.map((m) => (
                      <option key={m.id} value={m.id}>
                        Pertemuan {m.meetingNumber} ({m.maharahLabel})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedPdfMeeting === 'all') {
                        handleExportAllMeetingsPDF();
                      } else {
                        handleExportMeetingPDF(selectedPdfMeeting);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={observedClassMembers.length === 0}
                  className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Total Murid Terdaftar</p>
                <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                  {classStats.total} Murid
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Tingkat Kehadiran (P1–P4)</p>
                <p className="font-display text-2xl font-extrabold text-emerald-700 mt-1">
                  {classStats.attendancePct}%
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-semibold text-slate-500">Rata-Rata Nilai Evaluasi</p>
                <p className="font-display text-2xl font-extrabold text-sky-800 mt-1">
                  {classStats.avgScore} / 100
                </p>
              </div>
            </div>

            <ClassPerformanceSummary
              members={observedClassMembers}
              className={activeObservedClass.className}
              classCode={activeObservedClass.classCode}
            />

            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari nama murid..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-3 px-3">Nama Murid</th>
                    <th className="py-3 px-2 text-center">P1 (Istima&apos;)</th>
                    <th className="py-3 px-2 text-center">P2 (Kalam)</th>
                    <th className="py-3 px-2 text-center">P3 (Qira&apos;ah)</th>
                    <th className="py-3 px-2 text-center">P4 (Kitabah)</th>
                    <th className="py-3 px-2.5 text-right">Rata2</th>
                    <th className="py-3 px-3 text-right">Tuntas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 px-4 text-center text-slate-500">
                        {observedClassMembers.length === 0
                          ? `Belum ada murid yang bergabung ke kelas ${activeObservedClass.classCode}.`
                          : 'Tidak ada nama murid yang cocok dengan pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => {
                      const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
                      const scoresArr = keys
                        .map((k) => member.scores?.[k])
                        .filter((v): v is number => typeof v === 'number');
                      const avg =
                        scoresArr.length > 0
                          ? Math.round(scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length)
                          : null;
                      const doneCount = keys.filter((k) => member.completedSessions?.[k]).length;

                      return (
                        <tr key={member.studentUid} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 font-bold text-slate-900">{member.displayName}</td>
                          {keys.map((k) => {
                            const attended = member.attendance?.[k];
                            const score = member.scores?.[k];
                            return (
                              <td key={k} className="py-3 px-2 text-center">
                                <div className="inline-flex flex-col items-center">
                                  <span
                                    className={`font-semibold ${
                                      attended ? 'text-emerald-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {attended ? 'Hadir' : 'Belum'}
                                  </span>
                                  <span className="font-bold text-slate-900">
                                    {typeof score === 'number' ? `${score}` : '-'}
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                          <td className="py-3 px-2.5 text-right font-extrabold text-sky-800">
                            {avg !== null ? avg : '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-slate-700">
                            <span className="inline-flex items-center gap-1 justify-end">
                              {doneCount === 4 && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              )}
                              <span>{doneCount}/4</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* ==================== 2B. DOKUMENTASI GOOGLE MEET (READ-ONLY) ==================== */}
          <GMeetDocsSection
            classCode={activeObservedClass.classCode}
            classNameLabel={activeObservedClass.className}
            canManage={false}
            subtitle={`Dokumentasi screenshot Google Meet, tanggal pelaksanaan, dan tautan rekaman pembelajaran yang diunggah oleh ${activeObservedClass.teacherName}.`}
          />

          {/* ==================== 3. CATATAN OBSERVASI & PENILAIAN DOSEN PENGAMPU ==================== */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:hidden">
            <form
              onSubmit={handleNoteSubmit}
              className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <BookOpenCheck className="w-5 h-5 text-emerald-700" />
                  <span>Catatan Observasi Dosen Pengampu</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Berikan penilaian, catatan supervisi, atau rekomendasi perbaikan untuk pengajar kelas {activeObservedClass.classCode}.
                </p>
              </div>

              {noteBanner && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium ${
                    noteBanner.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {noteBanner.text}
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">Penilaian Implementasi</span>
                  <span className="font-bold text-amber-700 tabular-nums">{noteRating}/5 Bintang</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNoteRating(star)}
                      className="p-1.5 rounded-lg hover:bg-amber-100/70 transition-colors cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= noteRating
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
                    Aspek Pengamatan
                  </label>
                  <select
                    value={noteAspect}
                    onChange={(e) => setNoteAspect(e.target.value as ObserverNoteAspect)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {Object.entries(ASPECT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cakupan Pertemuan
                  </label>
                  <select
                    value={noteMeeting}
                    onChange={(e) => setNoteMeeting(e.target.value as FeedbackMeetingScope)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {Object.entries(MEETING_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Judul Catatan Pengamatan *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Contoh: Kualitas Media Istima' & Alur Pembelajaran"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Uraian Pengamatan &amp; Rekomendasi *
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={4}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Tuliskan hasil pengamatan, apresiasi, atau arahan penyempurnaan..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submittingNote}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {submittingNote ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Catatan...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Kirim Catatan Observasi</span>
                  </>
                )}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  Riwayat Catatan Observasi ({observerNotes.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Catatan yang Anda kirim otomatis tampil di Dashboard Guru kelas {activeObservedClass.classCode}.
                </p>
              </div>

              {observerNotes.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                  Belum ada catatan observasi untuk kelas ini.
                </div>
              ) : (
                <div className="space-y-3">
                  {observerNotes.map((item) => {
                    const meta = NOTE_STATUS_META[item.status] || NOTE_STATUS_META.baru;
                    return (
                      <div
                        key={item.noteId}
                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900">
                              {item.title}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-amber-500">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3.5 h-3.5 ${
                                    s <= item.rating
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300'
                                  }`}
                                />
                              ))}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                            {ASPECT_LABELS[item.aspect]}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                            {MEETING_LABELS[item.meetingId]}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {item.note}
                        </p>

                        {item.teacherReply && (
                          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                            <p className="text-[11px] font-bold text-sky-900">
                              Tanggapan Pengajar ({activeObservedClass.teacherName}):
                            </p>
                            <p className="text-xs text-sky-950 leading-relaxed">
                              {item.teacherReply}
                            </p>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>
                            {item.authorName} · {formatDateId(item.updatedAt || item.createdAt)}
                          </span>
                          {item.authorUid === currentUser?.uid && (
                            <button
                              type="button"
                              disabled={deletingNoteId === item.noteId}
                              onClick={async () => {
                                setDeletingNoteId(item.noteId);
                                try {
                                  await deleteObserverNote(item.classCode, item.noteId);
                                } finally {
                                  setDeletingNoteId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* ==================== 4. SARAN & KRITIK WEB DARI SISWA (READ-ONLY) ==================== */}
      <section className="bg-slate-50/70 rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-sky-700" />
              <span>Rekap Saran &amp; Kritik Web dari Siswa (Read-Only)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau penilaian pengalaman dan masukan pengembangan web langsung dari mahasiswa/siswa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenMeeting('p1')}
            className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer self-start"
          >
            Tinjau Ruang Pertemuan
          </button>
        </div>

        <StudentFeedbackView embeddedInTeacher />
      </section>
    </div>
  );
};
