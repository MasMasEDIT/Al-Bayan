import React, { useEffect, useMemo, useState } from 'react';
import { TEACHER_SILABUS_DATA } from '../data/learningData';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import { useAuth } from '../context/AuthContext';
import { ClassMemberRecord, ObserverNoteStatus, PertemuanId } from '../types';
import { ClassPerformanceSummary } from './ClassPerformanceSummary';
import { EditStudentModal, DeleteStudentModal } from './StudentManageModals';
import { StudentFeedbackView } from './StudentFeedbackView';
import { GMeetDocsSection } from './GMeetDocsSection';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BookOpenCheck,
  Sparkles,
  ScrollText,
  Clock,
  Layers,
  GraduationCap,
  Copy,
  Check,
  Loader2,
  FileText,
  Printer,
  Compass,
  Users,
  Plus,
  MonitorPlay,
  Download,
  FileDown,
  Search,
  CheckCircle2,
  ArrowRight,
  KeyRound,
  Pencil,
  Trash2,
  MessageSquarePlus,
  Eye,
  Link2,
  Star,
  UserX,
  AlertCircle,
  Mail,
  MailPlus,
} from 'lucide-react';

const PUBLIC_APP_URL = 'https://al-bayan-rho.vercel.app';

interface TeacherPortalViewProps {
  onOpenMeeting: (meetingId: PertemuanId) => void;
  onOpenPresentation: (meetingId: PertemuanId, startSlide?: number) => void;
  onOpenProfile?: () => void;
}

export const TeacherPortalView: React.FC<TeacherPortalViewProps> = ({
  onOpenMeeting,
  onOpenPresentation,
  onOpenProfile,
}) => {
  const {
    userProfile,
    setStudentPreview,
    teacherClasses,
    activeClassCode,
    setActiveTeacherClass,
    createClassroom,
    updateStudentMember,
    removeStudentMember,
    classMembers,
    classroomNotice,
    classObservers,
    observerEmailInvites,
    observerNotes,
    observerNotice,
    configureClassObserver,
    inviteObserverByEmail,
    removeObserverEmailInvite,
    removeClassObserver,
    replyToObserverNote,
  } = useAuth();

  const [selectedBab, setSelectedBab] = useState<number>(1);
  const [selectedGuideMeeting, setSelectedGuideMeeting] = useState<PertemuanId>('p1');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Class Creator State
  const [newClassName, setNewClassName] = useState<string>('');
  const [newCustomCode, setNewCustomCode] = useState<string>('');
  const [creatingClass, setCreatingClass] = useState<boolean>(false);
  const [classFormMsg, setClassFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Observer / Dosen Pengampu Config & Notes State
  const [obsCourseName, setObsCourseName] = useState<string>(
    'Pembelajaran Bahasa Arab Berbasis Online'
  );
  const [obsLecturerName, setObsLecturerName] = useState<string>(
    'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
  );
  const [obsPin, setObsPin] = useState<string>('FERY26');
  const [savingObs, setSavingObs] = useState<boolean>(false);
  const [obsMsg, setObsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [revokingObsUid, setRevokingObsUid] = useState<string | null>(null);
  const [obsInviteEmail, setObsInviteEmail] = useState<string>('mohferyfauzi.fs@um.ac.id');
  const [invitingByEmail, setInvitingByEmail] = useState<boolean>(false);
  const [deletingEmailInviteId, setDeletingEmailInviteId] = useState<string | null>(null);
  const [obsReplyDrafts, setObsReplyDrafts] = useState<
    Record<string, { status: ObserverNoteStatus; teacherReply: string }>
  >({});
  const [savingObsNoteId, setSavingObsNoteId] = useState<string | null>(null);

  // Student Recap Search, PDF Selection, and Edit/Delete Modal State
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedPdfMeeting, setSelectedPdfMeeting] = useState<'all' | PertemuanId>('all');
  const [editingMember, setEditingMember] = useState<ClassMemberRecord | null>(null);
  const [deletingMember, setDeletingMember] = useState<ClassMemberRecord | null>(null);
  const [studentActionMsg, setStudentActionMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [preselectedFeedbackStudentUid, setPreselectedFeedbackStudentUid] = useState<string>('');
  const feedbackSectionRef = React.useRef<HTMLElement | null>(null);

  // AI Exam Generator State for Teachers
  const [examTopic, setExamTopic] = useState<string>(
    "Maharah Istima' & Mufrodat الحج والعمرة (Hlm. 4-7)"
  );
  const [examType, setExamType] = useState<string>('Penilaian Harian (PH)');
  const [examCount, setExamCount] = useState<number>(5);
  const [generatingExam, setGeneratingExam] = useState<boolean>(false);
  const [generatedExam, setGeneratedExam] = useState<any | null>(null);
  const [examError, setExamError] = useState<string | null>(null);

  const activeSilabus =
    TEACHER_SILABUS_DATA.find((s) => s.bab === selectedBab) || TEACHER_SILABUS_DATA[0];
  const activeGuideMeeting =
    MEETINGS_CURRICULUM.find((m) => m.id === selectedGuideMeeting) || MEETINGS_CURRICULUM[0];
  const activeClassroom = teacherClasses.find((c) => c.classCode === activeClassCode) || null;

  useEffect(() => {
    if (!activeClassroom) return;
    setObsCourseName(
      activeClassroom.courseName || 'Pembelajaran Bahasa Arab Berbasis Online'
    );
    setObsLecturerName(
      activeClassroom.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'
    );
    setObsPin(activeClassroom.observerCode || 'FERY26');
    setObsMsg(null);
  }, [
    activeClassroom?.classCode,
    activeClassroom?.courseName,
    activeClassroom?.lecturerName,
    activeClassroom?.observerCode,
  ]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleSaveObserverConfig = async (enableState: boolean) => {
    if (!activeClassroom) return;
    setObsMsg(null);
    setSavingObs(true);
    try {
      const res = await configureClassObserver({
        classCode: activeClassroom.classCode,
        courseName: obsCourseName,
        lecturerName: obsLecturerName,
        observerCode: obsPin,
        observerEnabled: enableState,
      });
      if (res.ok) {
        setObsMsg({
          type: 'ok',
          text: enableState
            ? `Mode Observer aktif untuk ${obsLecturerName}. PIN Pengamat: ${res.observerCode}`
            : 'Akses Observer untuk kelas ini dinonaktifkan sementara.',
        });
      } else {
        setObsMsg({
          type: 'err',
          text: res.error || 'Gagal menyimpan pengaturan Observer.',
        });
      }
    } finally {
      setSavingObs(false);
    }
  };

  const handleRevokeObserver = async (observerUid: string, name: string) => {
    if (!activeClassroom) return;
    setObsMsg(null);
    setRevokingObsUid(observerUid);
    try {
      const res = await removeClassObserver(activeClassroom.classCode, observerUid);
      if (res.ok) {
        setObsMsg({
          type: 'ok',
          text: `Akses observer untuk "${name}" telah dicabut.`,
        });
      } else {
        setObsMsg({
          type: 'err',
          text: res.error || 'Gagal mencabut akses observer.',
        });
      }
    } finally {
      setRevokingObsUid(null);
    }
  };

  const activeClassEmailInvites = useMemo(
    () => observerEmailInvites.filter((inv) => inv.classCode === activeClassCode),
    [observerEmailInvites, activeClassCode]
  );

  const handleInviteObserverByEmail = async () => {
    if (!activeClassroom) return;
    setObsMsg(null);
    setInvitingByEmail(true);
    try {
      const targetEmail = obsInviteEmail.trim().toLowerCase();
      const res = await inviteObserverByEmail({
        classCode: activeClassroom.classCode,
        email: targetEmail,
        courseName: obsCourseName,
        lecturerName: obsLecturerName,
        observerCode: obsPin,
      });
      if (res.ok) {
        setObsMsg({
          type: 'ok',
          text: `Email ${targetEmail} berhasil ditambahkan ke daftar undangan Observer. Ketika ${obsLecturerName} klik "Masuk dengan Google" memakai email tersebut, akses Observer langsung aktif otomatis tanpa perlu memasukkan kode kelas.`,
        });
        setObsInviteEmail('');
      } else {
        setObsMsg({
          type: 'err',
          text: res.error || 'Gagal menambahkan undangan email dosen.',
        });
      }
    } finally {
      setInvitingByEmail(false);
    }
  };

  const handleDeleteEmailInvite = async (inviteId: string, email: string) => {
    setObsMsg(null);
    setDeletingEmailInviteId(inviteId);
    try {
      const res = await removeObserverEmailInvite(inviteId);
      if (res.ok) {
        setObsMsg({
          type: 'ok',
          text: `Undangan email untuk "${email}" telah dihapus.`,
        });
      } else {
        setObsMsg({
          type: 'err',
          text: res.error || 'Gagal menghapus undangan email.',
        });
      }
    } finally {
      setDeletingEmailInviteId(null);
    }
  };

  const handleSaveObserverNoteReply = async (
    noteId: string,
    defaultStatus: ObserverNoteStatus,
    defaultReply: string
  ) => {
    if (!activeClassroom) return;
    const draft = obsReplyDrafts[noteId] || {
      status: defaultStatus,
      teacherReply: defaultReply,
    };
    setSavingObsNoteId(noteId);
    try {
      await replyToObserverNote(activeClassroom.classCode, noteId, draft);
    } finally {
      setSavingObsNoteId(null);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setClassFormMsg(null);
    setCreatingClass(true);
    try {
      const res = await createClassroom({
        className: newClassName,
        customCode: newCustomCode || undefined,
      });
      if (res.ok) {
        setClassFormMsg({
          type: 'ok',
          text: `Kelas berhasil dibuat dengan Kode Kelas: ${res.classCode}. Bagikan kode ini kepada murid.`,
        });
        setNewClassName('');
        setNewCustomCode('');
      } else {
        setClassFormMsg({
          type: 'err',
          text: res.error || 'Gagal membuat kelas baru.',
        });
      }
    } finally {
      setCreatingClass(false);
    }
  };

  const filteredMembers = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return classMembers;
    return classMembers.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [classMembers, studentSearch]);

  const classStats = useMemo(() => {
    const total = classMembers.length;
    if (total === 0) {
      return { total: 0, attendancePct: 0, avgScore: 0 };
    }
    let attendedSlots = 0;
    let totalScore = 0;
    let scoredSlots = 0;
    const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
    classMembers.forEach((m) => {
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
  }, [classMembers]);

  const handleExportCSV = () => {
    if (classMembers.length === 0) return;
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
    const rows = classMembers.map((m) => {
      const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
      const vals = keys
        .map((k) => m.scores?.[k])
        .filter((v): v is number => typeof v === 'number');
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
    link.download = `Rekap_AlBayan_${activeClassCode || 'Kelas'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportMeetingPDF = (meetingId: PertemuanId) => {
    const meeting =
      MEETINGS_CURRICULUM.find((m) => m.id === meetingId) || MEETINGS_CURRICULUM[0];
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const todayStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    // Header Banner
    doc.setFillColor(7, 23, 43);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(251, 191, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('AL-BAYAN • LAPORAN HASIL PEMBELAJARAN BAHASA ARAB MA', 14, 11);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text(
      `Rekap Kehadiran & Nilai — Pertemuan ${meeting.meetingNumber}`,
      14,
      19
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(186, 230, 253);
    doc.text(
      `Materi: ${meeting.maharahLabel} (${meeting.pagesRef}) • Tema: Al-Hajju wal 'Umrah`,
      14,
      25.5
    );

    // Metadata Info Box
    doc.setTextColor(15, 23, 42);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, 36, pageWidth - 28, 30, 2, 2, 'FD');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Kelas:', 18, 42.5);
    doc.text('Kode Kelas:', 18, 49);
    doc.text('Madrasah:', 18, 55.5);
    doc.text('Mata Kuliah:', 18, 62);

    doc.setFont('helvetica', 'normal');
    doc.text(activeClassroom?.className || 'Kelas Bahasa Arab MA XII', 42, 42.5);
    doc.text(activeClassCode || '-', 42, 49);
    doc.text(
      activeClassroom?.schoolName || userProfile?.schoolName || 'Madrasah Aliyah',
      42,
      55.5
    );
    doc.text(
      activeClassroom?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online',
      42,
      62
    );

    const rightColLabelX = pageWidth / 2 + 4;
    const rightColValX = pageWidth / 2 + 34;
    doc.setFont('helvetica', 'bold');
    doc.text('Guru Pengampu:', rightColLabelX, 42.5);
    doc.text('Alokasi Waktu:', rightColLabelX, 49);
    doc.text('Tanggal Laporan:', rightColLabelX, 55.5);
    doc.text('Dosen Pengampu:', rightColLabelX, 62);

    doc.setFont('helvetica', 'normal');
    doc.text(
      userProfile?.displayName || activeClassroom?.teacherName || 'Guru Bahasa Arab',
      rightColValX,
      42.5
    );
    doc.text(meeting.duration, rightColValX, 49);
    doc.text(todayStr, rightColValX, 55.5);
    doc.text(
      activeClassroom?.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.',
      rightColValX,
      62
    );

    // Per-Meeting Summary Metrics
    const totalStudents = classMembers.length;
    const attendedCount = classMembers.filter((m) => m.attendance?.[meetingId]).length;
    const completedCount = classMembers.filter((m) => m.completedSessions?.[meetingId]).length;
    const scoreVals = classMembers
      .map((m) => m.scores?.[meetingId])
      .filter((v): v is number => typeof v === 'number');
    const avgMeetingScore =
      scoreVals.length > 0
        ? Math.round(scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length)
        : 0;
    const attPct = totalStudents > 0 ? Math.round((attendedCount / totalStudents) * 100) : 0;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(7, 23, 43);
    doc.text(
      `Ringkasan Pertemuan ${meeting.meetingNumber}:   Total Murid: ${totalStudents}   |   Hadir: ${attendedCount}/${totalStudents} (${attPct}%)   |   Rata-Rata Nilai: ${avgMeetingScore}/100   |   Tuntas: ${completedCount}/${totalStudents}`,
      14,
      74
    );

    // Table Rows
    const getPredikat = (score: number | null | undefined) => {
      if (typeof score !== 'number') return '-';
      if (score >= 85) return 'Mumtaz';
      if (score >= 75) return 'Jayyid Jiddan';
      if (score >= 60) return 'Jayyid';
      return 'Perlu Bimbingan';
    };

    const tableBody =
      classMembers.length > 0
        ? classMembers.map((member, idx) => {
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
        : [
            [
              '-',
              'Belum ada murid yang bergabung ke Kode Kelas ini.',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ];

    autoTable(doc, {
      startY: 79,
      head: [
        [
          'No',
          'Nama Murid',
          'Kehadiran',
          'Progres Langkah',
          'Nilai Evaluasi',
          'Status',
          'Predikat',
        ],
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
      styles: {
        fontSize: 8.5,
        cellPadding: 3,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 11 },
        1: { halign: 'left', cellWidth: 48 },
        2: { halign: 'center', cellWidth: 24 },
        3: { halign: 'center', cellWidth: 28 },
        4: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
        5: { halign: 'center', cellWidth: 20 },
        6: { halign: 'center', cellWidth: 27 },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    // Teacher Signature Block
    const finalY = ((doc as any).lastAutoTable?.finalY || 110) + 14;
    const pageHeight = doc.internal.pageSize.getHeight();
    let sigY = finalY;
    if (sigY + 34 > pageHeight - 15) {
      doc.addPage();
      sigY = 25;
    }

    const sigX = pageWidth - 72;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`${todayStr}`, sigX, sigY);
    doc.text('Guru Pengampu Bahasa Arab,', sigX, sigY + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(
      userProfile?.displayName || activeClassroom?.teacherName || 'Guru Bahasa Arab',
      sigX,
      sigY + 25
    );

    // Page Footer
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Al-Bayan • Buku Ajar Al-Hajju wal 'Umrah • Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, & Muhammad Khalil`,
        14,
        pageHeight - 10
      );
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 36, pageHeight - 10);
    }

    doc.save(
      `Laporan_Pertemuan_${meeting.meetingNumber}_${activeClassCode || 'Kelas'}.pdf`
    );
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

    // Header Banner
    doc.setFillColor(7, 23, 43);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(251, 191, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('AL-BAYAN • LAPORAN HASIL PEMBELAJARAN BAHASA ARAB MA', 14, 11);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text('Rekap Lengkap Kehadiran & Nilai — Semua Pertemuan (P1–P4)', 14, 19);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(186, 230, 253);
    doc.text(
      "Materi: 4 Maharah (Istima', Kalam, Qira'ah, Kitabah) • Tema: Al-Hajju wal 'Umrah",
      14,
      25.5
    );

    // Metadata Info Box
    doc.setTextColor(15, 23, 42);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, 35, pageWidth - 28, 28, 2, 2, 'FD');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('Kelas:', 18, 41.5);
    doc.text('Kode Kelas:', 18, 47.5);
    doc.text('Madrasah:', 18, 53.5);
    doc.text('Mata Kuliah:', 18, 59.5);

    doc.setFont('helvetica', 'normal');
    doc.text(activeClassroom?.className || 'Kelas Bahasa Arab MA XII', 44, 41.5);
    doc.text(activeClassCode || '-', 44, 47.5);
    doc.text(
      activeClassroom?.schoolName || userProfile?.schoolName || 'Madrasah Aliyah',
      44,
      53.5
    );
    doc.text(
      activeClassroom?.courseName || 'Pembelajaran Bahasa Arab Berbasis Online',
      44,
      59.5
    );

    const rightColLabelX = pageWidth / 2 + 12;
    const rightColValX = pageWidth / 2 + 44;
    doc.setFont('helvetica', 'bold');
    doc.text('Guru Pengampu:', rightColLabelX, 41.5);
    doc.text('Cakupan Laporan:', rightColLabelX, 47.5);
    doc.text('Tanggal Laporan:', rightColLabelX, 53.5);
    doc.text('Dosen Pengampu:', rightColLabelX, 59.5);

    doc.setFont('helvetica', 'normal');
    doc.text(
      userProfile?.displayName || activeClassroom?.teacherName || 'Guru Bahasa Arab',
      rightColValX,
      41.5
    );
    doc.text('Pertemuan 1 s.d. Pertemuan 4 (4 Maharah)', rightColValX, 47.5);
    doc.text(todayStr, rightColValX, 53.5);
    doc.text(
      activeClassroom?.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.',
      rightColValX,
      59.5
    );

    // Overall Class Summary
    const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
    const totalStudents = classMembers.length;
    const fullyCompletedCount = classMembers.filter((m) =>
      keys.every((k) => Boolean(m.completedSessions?.[k]))
    ).length;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(7, 23, 43);
    doc.text(
      `Ringkasan Kelas (P1–P4):   Total Murid: ${totalStudents}   |   Kehadiran Keseluruhan: ${classStats.attendancePct}%   |   Rata-Rata Nilai Kelas: ${classStats.avgScore}/100   |   Tuntas Penuh (4/4): ${fullyCompletedCount}/${totalStudents}`,
      14,
      70
    );

    const getPredikat = (score: number | null | undefined) => {
      if (typeof score !== 'number') return '-';
      if (score >= 85) return 'Mumtaz';
      if (score >= 75) return 'Jayyid Jiddan';
      if (score >= 60) return 'Jayyid';
      return 'Perlu Bimbingan';
    };

    const formatMeetingCell = (member: ClassMemberRecord, meetingId: PertemuanId) => {
      const attended = member.attendance?.[meetingId];
      const score = member.scores?.[meetingId];
      const stepsDone = member.completedSteps?.[meetingId]?.length || 0;
      const isDone = member.completedSessions?.[meetingId];
      const line1 = `${attended ? 'Hadir' : 'Belum'} | Nilai: ${typeof score === 'number' ? score : '-'}`;
      const line2 = `${stepsDone}/4 Lgk • ${isDone ? 'Tuntas' : 'Proses'}`;
      return `${line1}\n${line2}`;
    };

    const tableBody =
      classMembers.length > 0
        ? classMembers.map((member, idx) => {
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
              formatMeetingCell(member, 'p1'),
              formatMeetingCell(member, 'p2'),
              formatMeetingCell(member, 'p3'),
              formatMeetingCell(member, 'p4'),
              avg !== null ? String(avg) : '-',
              `${doneCount}/4`,
              getPredikat(avg),
            ];
          })
        : [
            [
              '-',
              'Belum ada murid yang bergabung ke Kode Kelas ini.',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ];

    autoTable(doc, {
      startY: 74,
      head: [
        [
          'No',
          'Nama Murid',
          "P1 (Istima')",
          'P2 (Kalam)',
          "P3 (Qira'ah)",
          'P4 (Kitabah)',
          'Rata2',
          'Tuntas',
          'Predikat',
        ],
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
      styles: {
        fontSize: 8,
        cellPadding: 2.5,
        textColor: [30, 41, 59],
        valign: 'middle',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'left', cellWidth: 52, fontStyle: 'bold' },
        2: { halign: 'center', cellWidth: 36 },
        3: { halign: 'center', cellWidth: 36 },
        4: { halign: 'center', cellWidth: 36 },
        5: { halign: 'center', cellWidth: 36 },
        6: { halign: 'center', cellWidth: 20, fontStyle: 'bold' },
        7: { halign: 'center', cellWidth: 18 },
        8: { halign: 'center', cellWidth: 25 },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    // Per-Meeting Breakdown Summary Table
    const afterMainTableY = ((doc as any).lastAutoTable?.finalY || 110) + 8;
    const summaryRows = MEETINGS_CURRICULUM.map((m) => {
      const mId = m.id;
      const hadir = classMembers.filter((mem) => mem.attendance?.[mId]).length;
      const tuntas = classMembers.filter((mem) => mem.completedSessions?.[mId]).length;
      const scores = classMembers
        .map((mem) => mem.scores?.[mId])
        .filter((v): v is number => typeof v === 'number');
      const avgM =
        scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const pctHadir = totalStudents > 0 ? Math.round((hadir / totalStudents) * 100) : 0;
      return [
        `Pertemuan ${m.meetingNumber}`,
        `${m.maharahLabel} (${m.pagesRef})`,
        `${hadir}/${totalStudents} (${pctHadir}%)`,
        scores.length > 0 ? `${avgM} / 100` : '-',
        `${tuntas}/${totalStudents}`,
      ];
    });

    let summaryStartY = afterMainTableY;
    if (summaryStartY + 48 > pageHeight - 16) {
      doc.addPage();
      summaryStartY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(7, 23, 43);
    doc.text('Statistik Capaian Per Pertemuan:', 14, summaryStartY);

    autoTable(doc, {
      startY: summaryStartY + 3,
      head: [['Pertemuan', 'Fokus Maharah & Halaman', 'Kehadiran', 'Rata-Rata Nilai', 'Tuntas']],
      body: summaryRows,
      theme: 'grid',
      headStyles: {
        fillColor: [7, 23, 43],
        textColor: [251, 191, 36],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center',
      },
      styles: {
        fontSize: 8,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 36, fontStyle: 'bold' },
        1: { halign: 'left', cellWidth: 113 },
        2: { halign: 'center', cellWidth: 44 },
        3: { halign: 'center', cellWidth: 40, fontStyle: 'bold' },
        4: { halign: 'center', cellWidth: 36 },
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    // Teacher Signature Block
    const finalY = ((doc as any).lastAutoTable?.finalY || summaryStartY + 38) + 10;
    let sigY = finalY;
    if (sigY + 30 > pageHeight - 14) {
      doc.addPage();
      sigY = 22;
    }

    const sigX = pageWidth - 78;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(`${todayStr}`, sigX, sigY);
    doc.text('Guru Pengampu Bahasa Arab,', sigX, sigY + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(
      userProfile?.displayName || activeClassroom?.teacherName || 'Guru Bahasa Arab',
      sigX,
      sigY + 23
    );

    // Page Footer
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Al-Bayan • Buku Ajar Al-Hajju wal 'Umrah • Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, & Muhammad Khalil`,
        14,
        pageHeight - 9
      );
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 36, pageHeight - 9);
    }

    doc.save(`Rekap_Semua_Pertemuan_P1-P4_${activeClassCode || 'Kelas'}.pdf`);
  };

  const handleGenerateExamQuestions = async () => {
    setGeneratingExam(true);
    setExamError(null);
    try {
      const response = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: `${examTopic} - ${examType} Bahasa Arab MA Kelas XII (Buku Ajar الحج والعمرة)`,
          level: 'menengah',
          count: examCount,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal meracik soal ujian dengan AI.');
      }

      const data = await response.json();
      if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('Soal tidak terbentuk. Silakan coba klik ulang.');
      }
      setGeneratedExam(data);
    } catch (err: any) {
      console.error(err);
      setExamError(err.message || 'Terjadi gangguan saat membuat soal ujian.');
    } finally {
      setGeneratingExam(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Teacher Welcome Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-amber-500/30 shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-400/30">
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>Portal Pendidik • Buku Ajar الحَجُّ وَالْعُمْرَةُ (4 Pertemuan)</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ruang Guru &amp; Asatidz: {userProfile?.displayName || 'Guru Pengampu'}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Kelola Kode Kelas untuk memantau kehadiran dan nilai murid Pertemuan 1–4, tampilkan slide proyektor Mode Presentasi, dan racik bank soal otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-amber-400/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                title="Ubah nama tampilan profil guru"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-300" />
                <span>Ubah Nama Profil</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenPresentation(selectedGuideMeeting, 0)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-2 transition-colors cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4" />
              <span>Buka Presentasi Proyektor</span>
            </button>

            <button
              type="button"
              data-tour="teacher-preview-student"
              onClick={() => setStudentPreview(true)}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              title="Pratinjau tampilan belajar siswa tanpa mengubah akun guru"
            >
              <GraduationCap className="w-4 h-4 text-amber-300" />
              <span>Pratinjau Mode Siswa</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 1. KELOLA KELAS & KODE GABUNG ==================== */}
      <section
        data-tour="teacher-classroom-manager"
        className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-sky-700" />
              <span>Kelola Kelas &amp; Kode Gabung Murid</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat kelas baru untuk mendapatkan Kode Kelas unik agar progres Pertemuan 1–4 murid langsung masuk ke rekap Anda.
            </p>
          </div>

          {activeClassroom && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs">
                <span className="text-slate-600">Kode Aktif: </span>
                <strong className="font-mono text-sm text-sky-900 tracking-wider">
                  {activeClassroom.classCode}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(activeClassroom.classCode, 'copy-code')}
                className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'copy-code' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    `Assalamu'alaikum. Silakan buka aplikasi Al-Bayan (${PUBLIC_APP_URL}) dan gabung kelas "${activeClassroom.className}" menggunakan Kode Kelas: ${activeClassroom.classCode}`,
                    'copy-wa'
                  )
                }
                className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'copy-wa' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Undangan Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Undangan Kelas</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {(classroomNotice || classFormMsg) && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-medium ${
              classFormMsg?.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            {classFormMsg?.text || classroomNotice}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Create New Class Form */}
          <form
            onSubmit={handleCreateClass}
            className="lg:col-span-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Buat Kelas Baru
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Kelas *
                </label>
                <input
                  type="text"
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Contoh: XII Agama 1"
                  maxLength={80}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Kode Kustom (Opsional)
                </label>
                <input
                  type="text"
                  value={newCustomCode}
                  onChange={(e) =>
                    setNewCustomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="Otomatis (mis. HAJ401)"
                  maxLength={10}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono uppercase text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingClass}
              className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {creatingClass ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Membuat Kelas...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Buat Kelas &amp; Kode</span>
                </>
              )}
            </button>
          </form>

          {/* Existing Teacher Classes Selector */}
          <div className="lg:col-span-6 space-y-2.5">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Daftar Kelas Anda ({teacherClasses.length})
            </p>
            {teacherClasses.length === 0 ? (
              <div className="p-4 rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
                Belum ada kelas dibuat. Buat kelas pertama Anda di samping untuk mendapatkan Kode Kelas.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {teacherClasses.map((cls) => {
                  const isActive = cls.classCode === activeClassCode;
                  return (
                    <button
                      key={cls.classCode}
                      type="button"
                      onClick={() => setActiveTeacherClass(cls.classCode)}
                      className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-sky-900 text-white border-sky-900'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm truncate">
                          {cls.className}
                        </span>
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md ${
                            isActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cls.classCode}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          isActive ? 'text-sky-200' : 'text-slate-500'
                        }`}
                      >
                        {isActive ? 'Kelas Aktif Dipantau' : 'Klik untuk pantau'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Panel Akses Dosen Pengampu / Observer (Read-Only) */}
        {activeClassroom && (
          <div className="pt-5 border-t border-slate-100 space-y-4 print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-emerald-700" />
                  <span>Akses Observer / Dosen Pengampu Mata Kuliah</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Undang dosen pengampu untuk memantau kelas <strong>{activeClassroom.className}</strong> dalam mode hanya-lihat (Read-Only) dan memberi catatan supervisi.
                </p>
              </div>
              <span
                className={`self-start px-3 py-1 rounded-xl border text-xs font-bold ${
                  activeClassroom.observerEnabled
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                {activeClassroom.observerEnabled ? 'Akses Observer Aktif' : 'Belum Diaktifkan'}
              </span>
            </div>

            {(obsMsg || observerNotice) && (
              <div
                className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                  obsMsg?.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{obsMsg?.text || observerNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200/80 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nama Mata Kuliah
                    </label>
                    <input
                      type="text"
                      value={obsCourseName}
                      onChange={(e) => setObsCourseName(e.target.value)}
                      maxLength={120}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Dosen Pengampu / Observer
                    </label>
                    <input
                      type="text"
                      value={obsLecturerName}
                      onChange={(e) => setObsLecturerName(e.target.value)}
                      maxLength={120}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      PIN Pengamat (4–12 Karakter)
                    </label>
                    <input
                      type="text"
                      value={obsPin}
                      onChange={(e) =>
                        setObsPin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                      }
                      maxLength={12}
                      placeholder="FERY26"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs uppercase text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-7 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingObs}
                      onClick={() => handleSaveObserverConfig(true)}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingObs ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {activeClassroom.observerEnabled
                          ? 'Simpan Pengaturan Observer'
                          : 'Aktifkan Akses Observer'}
                      </span>
                    </button>

                    {activeClassroom.observerEnabled && (
                      <button
                        type="button"
                        disabled={savingObs}
                        onClick={() => handleSaveObserverConfig(false)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Nonaktifkan
                      </button>
                    )}
                  </div>
                </div>

                {/* Tambahkan / Undang Langsung via Email Dosen */}
                <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MailPlus className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Tambahkan / Undang Langsung via Email Dosen</span>
                    </label>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      Otomatis Aktif Saat Login Google
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={obsInviteEmail}
                      onChange={(e) => setObsInviteEmail(e.target.value)}
                      placeholder="mohferyfauzi.fs@um.ac.id"
                      maxLength={200}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={invitingByEmail || !obsInviteEmail.trim()}
                      onClick={handleInviteObserverByEmail}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {invitingByEmail ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <MailPlus className="w-3.5 h-3.5" />
                      )}
                      <span>Tambahkan Email Dosen</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Setelah email dosen ditambahkan, cukup arahkan beliau klik{' '}
                    <strong>Masuk dengan Google</strong> memakai email tersebut (misalnya{' '}
                    <span className="font-mono text-slate-700">mohferyfauzi.fs@um.ac.id</span>)—peran{' '}
                    <strong>Observer</strong> dan kelas ini akan terhubung otomatis.
                  </p>
                </div>

                {activeClassroom.observerEnabled && activeClassroom.observerCode && (
                  <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        Kode Gabungan Observer:{' '}
                        <strong className="font-mono text-emerald-900">
                          {activeClassroom.classCode}-{activeClassroom.observerCode}
                        </strong>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const url = `${PUBLIC_APP_URL}/?observer=${activeClassroom.classCode}-${activeClassroom.observerCode}`;
                            handleCopyText(url, 'copy-obs-link');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === 'copy-obs-link' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Link Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Salin Link Undangan Observer</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const url = `${PUBLIC_APP_URL}/?observer=${activeClassroom.classCode}-${activeClassroom.observerCode}`;
                            const msg = `Assalamu'alaikum warahmatullahi wabarakatuh.\n\nYth. Bapak ${obsLecturerName},\nBerikut kami haturkan akses Pengamat (Observer) pada aplikasi pembelajaran bahasa Arab *Al-Bayan* untuk mata kuliah *${obsCourseName}*:\n\n• Kelas: ${activeClassroom.className}\n• Kode Undangan Observer: ${activeClassroom.classCode}-${activeClassroom.observerCode}\n• Tautan Langsung: ${url}\n\nBapak dapat langsung klik *Masuk dengan Google* menggunakan email ${activeClassEmailInvites[0]?.invitedEmail || 'mohferyfauzi.fs@um.ac.id'} atau masuk via tab *Dosen / Observer* untuk memantau progres murid dan memberikan catatan observasi secara langsung. Terima kasih.`;
                            handleCopyText(msg, 'copy-obs-wa');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === 'copy-obs-wa' ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Pesan WA Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Pesan Undangan Dosen</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Undangan Email Aktif ({activeClassEmailInvites.length})
                  </p>
                  {activeClassEmailInvites.length === 0 ? (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Belum ada email dosen yang didaftarkan. Tambahkan email dosen di panel kiri agar akses observer otomatis aktif saat beliau login Google.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeClassEmailInvites.map((inv) => {
                        const inviteLink = `${PUBLIC_APP_URL}/?observer=${inv.classCode}-${inv.inviteCode}`;
                        const mailSubject = encodeURIComponent(
                          `Undangan Observer Al-Bayan — ${inv.courseName} (${inv.className})`
                        );
                        const mailBody = encodeURIComponent(
                          `Assalamu'alaikum warahmatullahi wabarakatuh.\n\nYth. ${inv.lecturerName},\nAnda telah ditambahkan sebagai Observer (Mode Hanya-Lihat) untuk memantau pembelajaran bahasa Arab pada kelas "${inv.className}" (${inv.courseName}).\n\nSilakan buka tautan berikut lalu klik "Masuk dengan Google" menggunakan email ${inv.invitedEmail}:\n${inviteLink}\n\n(Kode cadangan jika diminta: ${inv.classCode}-${inv.inviteCode})\n\nTerima kasih.`
                        );
                        return (
                          <div
                            key={inv.inviteId}
                            className="p-3 rounded-xl bg-white border border-sky-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-slate-900 truncate flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                                <span className="truncate">{inv.invitedEmail}</span>
                              </p>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {inv.lecturerName} • PIN {inv.inviteCode}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={`mailto:${inv.invitedEmail}?subject=${mailSubject}&body=${mailBody}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold"
                                title="Buka aplikasi email untuk mengirim undangan"
                              >
                                <Mail className="w-3 h-3" />
                                <span>Kirim Email</span>
                              </a>
                              <button
                                type="button"
                                disabled={deletingEmailInviteId === inv.inviteId}
                                onClick={() => handleDeleteEmailInvite(inv.inviteId, inv.invitedEmail)}
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                title="Hapus undangan email"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Observer Sudah Terhubung ({classObservers.length})
                  </p>
                  {classObservers.length === 0 ? (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Belum ada dosen observer yang bergabung. Setelah {obsLecturerName} masuk, nama beliau akan muncul di sini.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {classObservers.map((obs) => (
                        <div
                          key={obs.observerUid}
                          className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-900 truncate">
                              {obs.displayName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {obs.lecturerTitle || 'Dosen Pengampu / Observer'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={revokingObsUid === obs.observerUid}
                            onClick={() => handleRevokeObserver(obs.observerUid, obs.displayName)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            <UserX className="w-3 h-3" />
                            <span>
                              {revokingObsUid === obs.observerUid ? 'Mencabut...' : 'Cabut Akses'}
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ==================== 2. PANDUAN MENGAJAR 4 PERTEMUAN & PRESENTASI ==================== */}
      <section
        data-tour="teacher-projector-guide"
        className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <MonitorPlay className="w-5 h-5 text-amber-600" />
              <span>Panduan Mengajar 4 Pertemuan &amp; Proyektor Kelas</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih pertemuan di bawah untuk melihat skenario mengajar 4 langkah atau menampilkan slide layar penuh di proyektor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPresentation(activeGuideMeeting.id, 0)}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4" />
              <span>Presentasi Pertemuan {activeGuideMeeting.meetingNumber}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenMeeting(activeGuideMeeting.id)}
              className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>Buka Ruang Belajar P{activeGuideMeeting.meetingNumber}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Meeting Switcher */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {MEETINGS_CURRICULUM.map((m) => {
            const isActive = m.id === selectedGuideMeeting;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedGuideMeeting(m.id)}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#07172b] text-white border-amber-400/60'
                    : 'bg-slate-50/70 text-slate-800 border-slate-200 hover:border-sky-400'
                }`}
              >
                <p
                  className={`text-xs font-extrabold ${
                    isActive ? 'text-amber-300' : 'text-sky-700'
                  }`}
                >
                  Pertemuan {m.meetingNumber} · {m.pagesRef}
                </p>
                <p className="font-display font-bold text-sm mt-0.5 line-clamp-1">
                  {m.maharahLabel}
                </p>
              </button>
            );
          })}
        </div>

        {/* 4-Step Guide Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {activeGuideMeeting.steps.map((st) => (
            <div
              key={st.stepId}
              className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-extrabold text-sky-800">
                    Langkah {st.stepNumber} · {st.phaseLabel}
                  </span>
                  <span className="text-slate-500 font-semibold tabular-nums">{st.duration}</span>
                </div>
                <h4 className="font-display font-bold text-sm text-slate-900">{st.title}</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{st.teacherInstruction}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPresentation(activeGuideMeeting.id, st.stepNumber - 1)}
                className="self-start text-xs font-bold text-amber-800 hover:text-amber-950 flex items-center gap-1 cursor-pointer"
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                <span>Tampilkan Slide Langkah {st.stepNumber}</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ==================== 3. REKAP KEHADIRAN & NILAI MURID (P1–P4) ==================== */}
      <section
        data-tour="teacher-student-recap"
        className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-700" />
              <span>
                Rekap Kehadiran &amp; Nilai Murid{' '}
                {activeClassroom ? `— ${activeClassroom.className} (${activeClassroom.classCode})` : ''}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau status hadir, progres langkah, dan nilai evaluasi Pertemuan 1 hingga Pertemuan 4 secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Unduh PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={classMembers.length === 0}
              className="px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Rekap CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Ringkasan</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics (Strict 3-Metric Discipline + tabular-nums) */}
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

        {/* Per-Meeting Average Score Comparison Bar Chart */}
        <ClassPerformanceSummary
          members={classMembers}
          className={activeClassroom?.className}
          classCode={activeClassCode}
        />

        {/* Search Input */}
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

        {/* Action feedback banner when teacher edits or deletes a student */}
        {studentActionMsg && (
          <div
            className={`px-4 py-3 rounded-2xl border text-xs font-medium flex items-center justify-between gap-2 ${
              studentActionMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{studentActionMsg.text}</span>
            <button
              type="button"
              onClick={() => setStudentActionMsg(null)}
              className="text-[11px] font-bold underline cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Clean Aligned Gradebook Table */}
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
                <th className="py-3 px-2.5 text-right">Tuntas</th>
                <th className="py-3 px-3 text-right print:hidden">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-slate-500">
                    {classMembers.length === 0
                      ? activeClassCode
                        ? `Belum ada murid yang bergabung ke kode ${activeClassCode}. Bagikan Kode Kelas agar murid masuk.`
                        : 'Buat kelas terlebih dahulu di atas untuk mulai memantau murid.'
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
                      <td className="py-3 px-2.5 text-right font-bold text-slate-700">
                        <span className="inline-flex items-center gap-1 justify-end">
                          {doneCount === 4 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                          <span>{doneCount}/4</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right print:hidden">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPreselectedFeedbackStudentUid(member.studentUid);
                              feedbackSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            title={`Kirim saran & perbaikan ke ${member.displayName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            <MessageSquarePlus className="w-3 h-3" />
                            <span>Saran</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentActionMsg(null);
                              setEditingMember(member);
                            }}
                            title={`Edit data ${member.displayName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentActionMsg(null);
                              setDeletingMember(member);
                            }}
                            title={`Hapus ${member.displayName} dari kelas`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {editingMember && (
          <EditStudentModal
            member={editingMember}
            onSave={async (studentUid, updates) => {
              const res = await updateStudentMember(studentUid, updates);
              if (res.ok) {
                setStudentActionMsg({
                  type: 'ok',
                  text: `Data murid "${updates.displayName.trim()}" berhasil diperbarui.`,
                });
              }
              return res;
            }}
            onClose={() => setEditingMember(null)}
          />
        )}

        {deletingMember && (
          <DeleteStudentModal
            member={deletingMember}
            onConfirm={async (studentUid) => {
              const removedName = deletingMember.displayName;
              const res = await removeStudentMember(studentUid);
              if (res.ok) {
                setStudentActionMsg({
                  type: 'ok',
                  text: `Murid "${removedName}" berhasil dihapus dari daftar kelas.`,
                });
              }
              return res;
            }}
            onClose={() => setDeletingMember(null)}
          />
        )}
      </section>

      {/* ==================== 3B. DOKUMENTASI GOOGLE MEET KELAS ==================== */}
      {activeClassroom && (
        <GMeetDocsSection
          classCode={activeClassroom.classCode}
          classNameLabel={activeClassroom.className}
          canManage
          subtitle={`Unggah foto screenshot Google Meet, tanggal pelaksanaan, link rekaman, dan catatan untuk kelas ${activeClassroom.className}. Dokumentasi tampil otomatis untuk Anda, Dosen Pengampu (Observer), dan Siswa.`}
        />
      )}

      {/* ==================== 4. KOTAK SARAN & KRITIK SISWA (PENGEMBANGAN WEB) ==================== */}
      <section
        ref={feedbackSectionRef}
        className="bg-slate-50/70 rounded-3xl p-5 sm:p-6 border border-slate-200 space-y-4 print:hidden"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-sky-700" />
              <span>Kotak Saran &amp; Kritik Siswa (Pengembangan Web)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau rating, kritik, dan saran fitur dari siswa untuk perbaikan web ini, atau kirimkan catatan belajar ke siswa.
            </p>
          </div>
        </div>

        <StudentFeedbackView
          embeddedInTeacher
          preselectedStudentUid={preselectedFeedbackStudentUid}
          onClearPreselectedStudent={() => setPreselectedFeedbackStudentUid('')}
        />
      </section>

      {/* ==================== 4B. CATATAN OBSERVASI DOSEN PENGAMPU ==================== */}
      {activeClassroom && (
        <section className="bg-white rounded-3xl p-6 sm:p-7 border border-emerald-200/80 shadow-xs space-y-4 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-emerald-700" />
                <span>
                  Catatan Observasi Dosen Pengampu ({observerNotes.length})
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tinjau catatan supervisi dari {activeClassroom.lecturerName || 'Moh. Fery Fauzi, S.Pd., M.Pd.I.'} untuk kelas {activeClassroom.classCode} dan kirimkan tindak lanjut Anda.
              </p>
            </div>
          </div>

          {observerNotes.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
              Belum ada catatan observasi dari dosen pengampu pada kelas {activeClassroom.classCode}.
            </div>
          ) : (
            <div className="space-y-3">
              {observerNotes.map((item) => {
                const draft = obsReplyDrafts[item.noteId] || {
                  status: item.status,
                  teacherReply: item.teacherReply || '',
                };
                return (
                  <div
                    key={item.noteId}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-emerald-950">{item.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= item.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                          {item.aspect}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px]">
                          {item.meetingId.toUpperCase()}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                          item.status === 'ditindaklanjuti'
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                            : item.status === 'dibaca'
                              ? 'bg-sky-50 text-sky-900 border-sky-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                        }`}
                      >
                        {item.status === 'ditindaklanjuti'
                          ? 'Ditindaklanjuti'
                          : item.status === 'dibaca'
                            ? 'Sudah Dibaca'
                            : 'Catatan Baru'}
                      </span>
                    </div>

                    <div>
                      <p className="font-bold text-xs sm:text-sm text-slate-900">{item.title}</p>
                      <p className="text-xs sm:text-sm text-slate-700 mt-1 leading-relaxed">
                        {item.note}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row gap-2">
                      <select
                        aria-label="Status catatan observasi"
                        value={draft.status}
                        onChange={(e) =>
                          setObsReplyDrafts((prev) => ({
                            ...prev,
                            [item.noteId]: {
                              ...draft,
                              status: e.target.value as ObserverNoteStatus,
                            },
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:border-emerald-600 focus:outline-none"
                      >
                        <option value="baru">Catatan Baru</option>
                        <option value="dibaca">Sudah Dibaca</option>
                        <option value="ditindaklanjuti">Ditindaklanjuti</option>
                      </select>

                      <input
                        type="text"
                        maxLength={1500}
                        value={draft.teacherReply}
                        onChange={(e) =>
                          setObsReplyDrafts((prev) => ({
                            ...prev,
                            [item.noteId]: {
                              ...draft,
                              teacherReply: e.target.value,
                            },
                          }))
                        }
                        placeholder="Tulis tanggapan atau rencana tindak lanjut untuk dosen pengampu..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />

                      <button
                        type="button"
                        disabled={savingObsNoteId === item.noteId}
                        onClick={() =>
                          handleSaveObserverNoteReply(item.noteId, item.status, item.teacherReply || '')
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        {savingObsNoteId === item.noteId ? 'Menyimpan...' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== 5. SILABUS & ATP 4 MAHARAH ==================== */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-sky-700" />
            <span>Silabus 4 Maharah · الحَجُّ وَالْعُمْرَةُ (Buku Ajar PBAO)</span>
          </h2>
          <span className="text-xs text-slate-500">Kelas XII Madrasah Aliyah</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TEACHER_SILABUS_DATA.map((s) => {
            const isSelected = s.bab === selectedBab;
            return (
              <button
                key={s.bab}
                type="button"
                onClick={() => setSelectedBab(s.bab)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-sky-900 text-white border-sky-900 shadow-md'
                    : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className={`font-bold ${isSelected ? 'text-amber-300' : 'text-sky-700'}`}>
                    Maharah {s.bab}
                  </span>
                  <span className="font-arabic font-bold text-sm">{s.temaArab}</span>
                </div>
                <h4 className="font-semibold text-xs leading-snug line-clamp-2 mt-1">{s.tema}</h4>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Silabus Details Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="text-[11px] font-bold text-sky-800 uppercase tracking-wider bg-sky-50 px-2.5 py-1 rounded-md">
              {activeSilabus.maharah}
            </span>
            <h3 className="font-display text-xl font-bold text-slate-900 mt-2">
              {activeSilabus.tema}
            </h3>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>
                Alokasi Waktu: <strong className="text-slate-800">{activeSilabus.alokasiWaktu}</strong>
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              handleCopyText(
                `Perangkat Ajar Bahasa Arab MA (الحج والعمرة)\n${activeSilabus.maharah}\nTema: ${activeSilabus.tema}\nTarkib: ${activeSilabus.tarkib}\nAlokasi: ${activeSilabus.alokasiWaktu}\nKompetensi Dasar:\n${activeSilabus.kompetensiDasar.map((c, i) => `${i + 1}. ${c}`).join('\n')}\nIndikator:\n${activeSilabus.indikator.map((ind, i) => `${i + 1}. ${ind}`).join('\n')}\nPanduan: ${activeSilabus.panduanAktivitas}`,
                `silabus-${activeSilabus.bab}`
              )
            }
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer self-start sm:self-auto"
          >
            {copiedId === `silabus-${activeSilabus.bab}` ? (
              <>
                <Check className="w-3.5 h-3.5 text-sky-600" />
                <span className="text-sky-700">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Salin Ringkasan RPP</span>
              </>
            )}
          </button>
        </div>

        {/* Content Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-200/80 space-y-4">
            <div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2.5">
                <Layers className="w-4 h-4 text-sky-600" />
                <span>Kompetensi Dasar (KD)</span>
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {activeSilabus.kompetensiDasar.map((kd, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{kd}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-200">
              <h4 className="font-bold text-xs uppercase tracking-wider text-amber-800 flex items-center gap-1.5 mb-2.5">
                <FileText className="w-4 h-4 text-amber-600" />
                <span>Indikator Pencapaian</span>
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {activeSilabus.indikator.map((ind, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{ind}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-sky-50/40 rounded-2xl p-5 border border-sky-100 space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-sky-900 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-sky-700" />
              <span>Fokus Kaidah &amp; Materi Pokok</span>
            </h4>
            <div className="space-y-2 text-xs">
              <div>
                <p className="font-semibold text-slate-500 text-[11px]">Fokus Kosakata &amp; Qawa&apos;id:</p>
                <p className="font-bold text-sky-950 font-arabic text-base mt-0.5 leading-relaxed">
                  {activeSilabus.tarkib}
                </p>
              </div>
              <div className="pt-2 border-t border-sky-100">
                <p className="font-semibold text-slate-500 text-[11px]">Rincian Halaman Buku Ajar:</p>
                <p className="text-slate-800 leading-relaxed mt-0.5">{activeSilabus.materiPokok}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200/80">
          <h4 className="font-bold text-xs uppercase tracking-wider text-amber-900 flex items-center gap-1.5 mb-2">
            <FileText className="w-4 h-4 text-amber-700" />
            <span>Rekomendasi Aktivitas Kelas &amp; Penguatan Kemahiran Bahasa</span>
          </h4>
          <p className="text-xs text-amber-950 leading-relaxed font-medium">
            {activeSilabus.panduanAktivitas}
          </p>
        </div>
      </div>

      {/* ==================== 5. AI EXAM & QUIZ GENERATOR ==================== */}
      <div className="bg-gradient-to-br from-[#07172b] via-[#0b2b4d] to-[#07172b] rounded-3xl p-6 sm:p-8 text-white border border-sky-500/30 shadow-xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shadow-lg">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              Generator Bank Soal &amp; Ujian Otomatis
            </h3>
            <p className="text-xs text-slate-300">
              Rancang butir soal Penilaian Harian (PH), PTS, atau PAS materi الحَجُّ وَالْعُمْرَةُ Kelas XII MA lengkap dengan kunci jawaban.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-sky-200">Pilih Maharah / Materi Soal:</label>
            <select
              value={examTopic}
              onChange={(e) => setExamTopic(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-sky-700/50 text-white focus:outline-none focus:border-amber-400"
            >
              <option value="Maharah Istima' & Mufrodat الحج والعمرة (Hlm. 4-7)">
                Pertemuan 1 · Maharah Istima&apos; &amp; Mufrodat
              </option>
              <option value="Maharah Kalam: Hiwar Salim-Jamil & Manasik (Hlm. 8-12)">
                Pertemuan 2 · Maharah Kalam &amp; Gambar Manasik
              </option>
              <option value="Maharah Qira'ah: Teks Umrah Keluarga, Sa'id & Haji Zahrah (Hlm. 13-18)">
                Pertemuan 3 · Maharah Qira&apos;ah &amp; Koreksi Fakta
              </option>
              <option value="Maharah Kitabah & Qawa'id: Anwa'ul Khabar & Tartibul Jumal (Hlm. 19-27)">
                Pertemuan 4 · Maharah Kitabah &amp; Anwa&apos;ul Khabar
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-sky-200">Jenis Evaluasi:</label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-sky-700/50 text-white focus:outline-none focus:border-amber-400"
            >
              <option value="Penilaian Harian (PH)">Penilaian Harian (PH)</option>
              <option value="Penilaian Tengah Semester (PTS)">Penilaian Tengah Semester (PTS)</option>
              <option value="Penilaian Akhir Semester (PAS)">Penilaian Akhir Semester (PAS)</option>
              <option value="Kuis Cepat Apersepsi">Kuis Cepat Apersepsi</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-sky-200">Jumlah Butir Soal:</label>
            <div className="flex gap-2">
              {[3, 5, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setExamCount(num)}
                  className={`flex-1 py-2.5 rounded-xl border font-bold transition-colors cursor-pointer tabular-nums ${
                    examCount === num
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {num} Soal
                </button>
              ))}
            </div>
          </div>
        </div>

        {examError && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500 text-rose-200 text-xs">
            {examError}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleGenerateExamQuestions}
            disabled={generatingExam}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {generatingExam ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sedang Meracik Butir Soal MA...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Hasilkan Bank Soal Sekarang</span>
              </>
            )}
          </button>
        </div>

        {generatedExam && generatedExam.questions && generatedExam.questions.length > 0 && (
          <div className="bg-slate-950/80 rounded-2xl p-5 border border-sky-500/40 text-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h4 className="font-bold text-white text-sm">
                  Hasil Bank Soal ({generatedExam.questions.length} Butir)
                </h4>
                <p className="text-[11px] text-sky-300">
                  {examTopic} • {examType}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    generatedExam.questions
                      .map(
                        (q: any, i: number) =>
                          `${i + 1}. ${q.question}\n${q.arabicPhrase ? `(${q.arabicPhrase})\n` : ''}${q.options
                            .map((o: string, oi: number) => `   [${String.fromCharCode(65 + oi)}] ${o}`)
                            .join('\n')}\nKunci: [${String.fromCharCode(65 + q.correctIndex)}]\nPembahasan: ${
                            q.explanation
                          }\n`
                      )
                      .join('\n---\n\n'),
                    'all-generated-exam'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold text-amber-300 cursor-pointer"
              >
                {copiedId === 'all-generated-exam' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-sky-400" />
                    <span>Tersalin ke Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Semua Soal</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {generatedExam.questions.map((q: any, idx: number) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                >
                  <p className="font-bold text-white text-sm">
                    {idx + 1}. {q.question}
                  </p>
                  {q.arabicPhrase && (
                    <p className="font-arabic text-xl text-amber-300 text-right leading-loose">
                      {q.arabicPhrase}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options?.map((opt: string, optIdx: number) => (
                      <div
                        key={optIdx}
                        className={`p-2 rounded-lg border text-xs ${
                          optIdx === q.correctIndex
                            ? 'bg-sky-950/80 border-sky-400/80 text-sky-200 font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span className="font-bold mr-1.5">[{String.fromCharCode(65 + optIdx)}]</span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 text-[11px] text-amber-200/90 bg-amber-950/30 p-2.5 rounded-lg border border-amber-900/40">
                    <span className="font-bold text-amber-400">Kunci &amp; Pembahasan: </span>
                    {q.explanation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
