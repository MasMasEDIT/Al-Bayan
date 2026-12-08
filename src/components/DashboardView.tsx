import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { speakArabic } from '../lib/audio';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import { BOOK_METADATA, MUFRODAT_DATA } from '../data/learningData';
import { PertemuanId } from '../types';
import { LearningJourney } from './LearningJourney';
import { AchievementsPanel, isMeetingBadgeUnlocked } from './AchievementsPanel';
import { GMeetDocsSection } from './GMeetDocsSection';
import {
  BookOpen,
  Compass,
  MessageSquare,
  Sparkles,
  Award,
  Bookmark,
  Volume2,
  Flame,
  ArrowRight,
  Target,
  BotMessageSquare,
  BookOpenCheck,
  Calendar,
  Trophy,
  RotateCw,
  ChevronRight,
  Gamepad2,
  Film,
  Gift,
  Check,
  BookOpenText,
  LayoutGrid,
  Users,
  CheckCircle2,
  MonitorPlay,
  KeyRound,
  LogOut,
  Loader2,
  Pencil,
  MessageSquarePlus,
} from 'lucide-react';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
  onOpenMeeting: (meetingId: PertemuanId) => void;
  onOpenPresentation?: (meetingId: PertemuanId) => void;
  onOpenProfile?: () => void;
}

type MenuFilter = 'all' | 'maharah' | 'interaktif' | 'ai';

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenMeeting,
  onOpenPresentation,
  onOpenProfile,
}) => {
  const {
    userProfile,
    savedWords,
    progressList,
    quizResults,
    awardXP,
    sessionProgressMap,
    joinedClass,
    teacherClasses,
    activeClassCode,
    classMembers,
    joinClassByCode,
    leaveJoinedClass,
    classroomNotice,
    feedbackList,
    meetDocs,
    isStudentPreview,
  } = useAuth();
  const isGuru = userProfile?.role === 'guru' && !isStudentPreview;
  const unreadTeacherFeedbackCount = !isGuru
    ? feedbackList.filter((f) => f.direction === 'teacher_to_student' && f.status !== 'selesai').length
    : 0;
  const activeTeacherClass = teacherClasses.find((c) => c.classCode === activeClassCode) || null;
  const teacherAvgScore = (() => {
    const keys: PertemuanId[] = ['p1', 'p2', 'p3', 'p4'];
    let sum = 0;
    let count = 0;
    classMembers.forEach((m) => {
      keys.forEach((k) => {
        const sc = m.scores?.[k];
        if (typeof sc === 'number') {
          sum += sc;
          count++;
        }
      });
    });
    return count > 0 ? Math.round(sum / count) : 0;
  })();

  const [menuFilter, setMenuFilter] = useState<MenuFilter>('all');
  const [classCodeInput, setClassCodeInput] = useState<string>('');
  const [joiningClass, setJoiningClass] = useState<boolean>(false);
  const [joinFeedback, setJoinFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const handleJoinClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinFeedback(null);
    setJoiningClass(true);
    try {
      const res = await joinClassByCode(classCodeInput);
      if (res.ok) {
        setJoinFeedback({
          type: 'ok',
          text: `Berhasil bergabung ke kelas ${res.className}. Kehadiran & nilai Anda otomatis tersinkron ke guru.`,
        });
        setClassCodeInput('');
      } else {
        setJoinFeedback({
          type: 'err',
          text: res.error || 'Kode kelas tidak ditemukan.',
        });
      }
    } finally {
      setJoiningClass(false);
    }
  };

  // Rotating Arabic Wisdom Quotes (Mahfudzot & Hadits)
  const quotesList = [
    {
      arabic: 'مَنْ سَلَكَ طَرِيْقًا يَلْتَمِسُ فِيْهِ عِلْمًا، سَهَّلَ اللهُ لَهُ بِهِ طَرِيْقًا إِلَى الْجَنَّةِ',
      transliteration: 'Man salaka thariiqan yaltamisu fiihi \'ilman, sahhalallaahu lahu bihii thariiqan ilal jannah',
      meaning: 'Barangsiapa menempuh suatu jalan untuk mencari ilmu, maka Allah akan memudahkan baginya jalan menuju surga.',
      source: 'Hadits Shahih Riwayat Imam Muslim',
    },
    {
      arabic: 'مَنْ جَدَّ وَجَدَ، وَمَنْ سَارَ عَلَى الدَّرْبِ وَصَلَ',
      transliteration: 'Man jadda wajada, wa man saara \'alad-darbi washala',
      meaning: 'Barangsiapa bersungguh-sungguh niscaya ia berhasil, dan barangsiapa berjalan di jalurnya niscaya ia akan sampai.',
      source: 'Mahfudzot Pilihan Santri',
    },
    {
      arabic: 'الْوَقْتُ أَثْمَنُ مِنَ الذَّهَبِ، وَإِنْ لَمْ تَقْطَعْهُ قَطَعَكَ',
      transliteration: 'Al-waqtu atsmanu minadz-dzahabi, wa in lam taqtha\'hu qatha\'aka',
      meaning: 'Waktu lebih berharga daripada emas, dan jika engkau tidak memanfaatkannya ia akan menebasmu.',
      source: 'Syair Hikmah Syafi\'iyyah',
    },
    {
      arabic: 'تَعَلَّمُوا الْعَرَبِيَّةَ فَإِنَّهَا مِنْ دِيْنِكُمْ',
      transliteration: 'Ta\'allamul \'Arabiyyata fa-innahaa min diinikum',
      meaning: 'Pelajarilah bahasa Arab, karena sesungguhnya bahasa Arab adalah bagian dari agama kalian.',
      source: 'Atsar Sahabat Umar bin Khattab r.a.',
    },
  ];

  const [activeQuoteIdx, setActiveQuoteIdx] = useState<number>(0);
  const currentQuote = quotesList[activeQuoteIdx];

  // Daily Mystery Gift State
  const [mysteryClaimed, setMysteryClaimed] = useState<boolean>(() => {
    return localStorage.getItem('albayan_daily_mystery_date') === new Date().toDateString();
  });

  const handleClaimMystery = async () => {
    if (mysteryClaimed) return;
    setMysteryClaimed(true);
    localStorage.setItem('albayan_daily_mystery_date', new Date().toDateString());
    await awardXP(15);
  };

  const nextQuote = () => {
    setActiveQuoteIdx((prev) => (prev + 1) % quotesList.length);
  };

  // Rank / Level Progression Calculation
  const currentXP = userProfile?.xp || 0;
  let levelTitle = 'Santri Baru';
  let nextLevelXP = 100;
  let prevLevelXP = 0;

  if (currentXP < 100) {
    levelTitle = 'Santri Baru (Pemula)';
    nextLevelXP = 100;
    prevLevelXP = 0;
  } else if (currentXP < 300) {
    levelTitle = 'Santri Teladan (Menengah)';
    nextLevelXP = 300;
    prevLevelXP = 100;
  } else if (currentXP < 600) {
    levelTitle = 'Bintang Kelas Aliyah';
    nextLevelXP = 600;
    prevLevelXP = 300;
  } else if (currentXP < 1000) {
    levelTitle = 'Duta Bahasa Arab MA';
    nextLevelXP = 1000;
    prevLevelXP = 600;
  } else {
    levelTitle = 'Syabab Lughowi (Mahir / Ustadz Muda)';
    nextLevelXP = 2000;
    prevLevelXP = 1000;
  }

  const progressPercent = Math.min(
    100,
    Math.round(((currentXP - prevLevelXP) / (nextLevelXP - prevLevelXP)) * 100)
  );

  // Unified Beranda Menu Directory (replaces overflowing top sub-navbar)
  const unifiedMenuItems = [
    {
      id: 'mufrodat',
      category: 'maharah' as const,
      title: 'Mufrodat Haji',
      subtitle: 'Istima’ & Flashcard · Hlm. 4–7',
      desc: `${MUFRODAT_DATA.length} kosakata bergambar perjalanan umrah & audio pelafalan penutur.`,
      icon: BookOpen,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'hiwar',
      category: 'maharah' as const,
      title: 'Hiwar & Gambar',
      subtitle: 'Maharah Kalam · Hlm. 8–12',
      desc: 'Roleplay Salim-Jamil & kartu gambar Masjid Nabawi-Ka’bah.',
      icon: MessageSquare,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'qiraah',
      category: 'maharah' as const,
      title: "Qira'ah & Manasik",
      subtitle: "Maharah Qira'ah · Hlm. 13–18",
      desc: '4 teks bacaan berharakat jelas & peta manasik 6 tahap.',
      icon: BookOpenText,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'qawaid',
      category: 'maharah' as const,
      title: "Qawa'id Khabar",
      subtitle: 'Kitabah & Nahwu · Hlm. 19–27',
      desc: "Simulator Anwa'ul Khabar, Dhamir Rabith & susun kalimat.",
      icon: Compass,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'games',
      category: 'interaktif' as const,
      title: 'Game Seru (XP)',
      subtitle: 'Arena Bermain · +XP Harian',
      desc: 'Tebak cepat mufrodat, susun paragraf Shalih & rangkai huruf.',
      icon: Gamepad2,
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'videos',
      category: 'interaktif' as const,
      title: 'Video Animasi',
      subtitle: 'Teater Cerita · Audio-Visual',
      desc: 'Animasi dialog & cerita perjalanan umrah bersuara Arab.',
      icon: Film,
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'quiz',
      category: 'interaktif' as const,
      title: 'Ujian & Kuis',
      subtitle: `Evaluasi · ${quizResults.length} Riwayat`,
      desc: 'Kuis pilihan ganda kurikulum MA & generator kuis AI.',
      icon: Award,
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'tutor',
      category: 'ai' as const,
      title: 'Tutor Ustadz AI',
      subtitle: 'Asisten Belajar · 24/7',
      desc: 'Tanya jawab mufrodat, nahwu & contoh kalimat berharakat.',
      icon: BotMessageSquare,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'irab',
      category: 'ai' as const,
      title: "Bedah I'rab AI",
      subtitle: 'Analisis Kata · Mubtada Khabar',
      desc: 'Urai kedudukan kata, jenis isim/fi’il & harakat akhir.',
      icon: Sparkles,
      tone: 'bg-sky-50 text-sky-800',
    },
    {
      id: 'saved',
      category: 'ai' as const,
      title: 'Kamus Saya',
      subtitle: `Catatan · ${savedWords.length} Kata`,
      desc: 'Daftar kosakata favorit pribadi yang tersimpan di Firestore.',
      icon: Bookmark,
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'feedback',
      category: 'ai' as const,
      title: 'Saran & Kritik Web',
      subtitle: unreadTeacherFeedbackCount > 0 ? `${unreadTeacherFeedbackCount} Catatan Guru` : 'Pengembangan Web',
      desc: isGuru
        ? 'Pantau saran, rating, dan kritik siswa untuk pengembangan web ini.'
        : 'Beri rating, kritik, laporan kendala & usulan fitur untuk web ini.',
      icon: MessageSquarePlus,
      tone: 'bg-sky-50 text-sky-800',
    },
    ...(isGuru
      ? [
          {
            id: 'teacher',
            category: 'ai' as const,
            title: 'Portal Guru & Bank Soal',
            subtitle: 'Khusus Pendidik · Silabus & AI',
            desc: 'Silabus 4 Maharah MA, RPP & generator bank soal PH/PTS/PAS.',
            icon: BookOpenCheck,
            tone: 'bg-amber-100 text-amber-950',
          },
        ]
      : []),
  ];

  const filteredMenuItems =
    menuFilter === 'all'
      ? unifiedMenuItems
      : unifiedMenuItems.filter((item) => item.category === menuFilter);

  // 4 Maharah Kurikulum Buku Ajar الحَجُّ وَالْعُمْرَةُ (Semester Gasal / XII MA)
  const chaptersMA = [
    {
      num: 1,
      tabTarget: 'mufrodat',
      arab: 'مَهَارَةُ الْاِسْتِمَاعِ',
      judul: "Maharah Istima' · Mufrodat & Audio Al-'Umrah",
      fokus: 'Kosakata Manasik Hlm. 5 & Simak Kisah Perjalanan Umrah',
      completed: progressList.some((p) => p.category === 'mufrodat' && p.completed),
      totalItems: `${MUFRODAT_DATA.length} Kosakata + Gambar`,
      level: 'Hlm. 4–7',
    },
    {
      num: 2,
      tabTarget: 'hiwar',
      arab: 'مَهَارَةُ الْكَلَامِ',
      judul: 'Maharah Kalam · Hiwar Salim & Jamil + Kartu Gambar',
      fokus: 'Dialog Liburan Makkah-Madinah & Monolog 4 Gambar Suci',
      completed: progressList.some((p) => p.category === 'hiwar' && p.completed),
      totalItems: '3 Hiwar + 4 Gambar',
      level: 'Hlm. 8–12',
    },
    {
      num: 3,
      tabTarget: 'qiraah',
      arab: 'مَهَارَةُ الْقِرَاءَةِ',
      judul: "Maharah Qira'ah · Studio Bacaan & Peta Manasik",
      fokus: '4 Teks Bacaan, Uji Benar/Salah (صحيح/خطأ) & Rute Haji Zahrah',
      completed: progressList.some((p) => p.category === 'qiraah' && p.completed),
      totalItems: '4 Teks + 6 Tahap Manasik',
      level: 'Hlm. 13–18',
    },
    {
      num: 4,
      tabTarget: 'qawaid',
      arab: 'مَهَارَةُ الْكِتَابَةِ وَالْقَوَاعِدِ',
      judul: "Maharah Kitabah · Anwa'ul Khabar & Tartibul Jumal",
      fokus: 'Simulator Khabar "الحاج", Dhamir Rabith & Rangkai Huruf',
      completed: progressList.some((p) => p.category === 'qawaid' && p.completed),
      totalItems: 'Lab Khabar + Paragraf',
      level: 'Hlm. 19–27',
    },
  ];

  // Leaderboard Santri MA
  const santriLeaderboard = [
    { rank: 1, name: 'Ahmad Fauzi', madrasah: 'MAN 1 Model', xp: 520, badge: '🥇 Mumtaz' },
    { rank: 2, name: 'Fatimah Az-Zahra', madrasah: 'MA Ali Maksum', xp: 460, badge: '🥈 Jayyid Jiddan' },
    { rank: 3, name: 'Salman Al-Farisi', madrasah: 'MAN Insan Cendekia', xp: 410, badge: '🥉 Jayyid' },
    { rank: 4, name: 'Zaid bin Tsabit', madrasah: 'MA Al-Azhar', xp: 340, badge: '⭐ Rajin' },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-14">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white p-6 sm:p-8 border border-amber-500/25 shadow-xl shadow-sky-950/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-bold flex-wrap">
              <span className="font-arabic text-base">لَبَّيْكَ اللّٰهُمَّ عُمْرَةً وَحَجًّا</span>
              <span aria-hidden="true">·</span>
              <span>{isGuru ? 'Portal Pendidik MA XII' : 'Buku Ajar الحَجُّ وَالْعُمْرَةُ · Semester Gasal'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">Karya Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white">
              Ahlan wa Sahlan, {userProfile?.displayName || 'Penuntut Ilmu'}!
            </h1>

            <p className="text-sky-100/90 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Semua modul pembelajaran Bahasa Arab bertema <strong>الحَجُّ وَالْعُمْرَةُ</strong> kini tersusun rapi dalam satu halaman Beranda ini.
              {isGuru
                ? ' Kelola silabus 4 Maharah, Kompetensi Dasar & Indikator, serta generator bank soal ujian otomatis.'
                : ' Pilih modul materi, video animasi, game interaktif, atau Tanya Ustadz AI langsung dari menu utama di bawah.'}
            </p>
          </div>

          {/* Right Hero Card: Educator Class Card (Guru) OR Student Level/XP/Streak/Lencana Card (Siswa) */}
          {isGuru ? (
            <div className="bg-slate-950/75 border border-amber-400/35 rounded-2xl p-5 min-w-[270px] backdrop-blur-md space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-sky-900/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold text-sm shrink-0">
                    <BookOpenCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{userProfile?.displayName}</p>
                    <p className="text-xs text-amber-300 font-semibold truncate">
                      {activeTeacherClass ? activeTeacherClass.className : 'Mode Pendidik MA XII'}
                    </p>
                  </div>
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    title="Ubah nama profil"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Ubah Nama</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-400">Kode Kelas</p>
                  <p className="font-mono font-extrabold text-sm text-amber-300 mt-0.5">
                    {activeClassCode || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Murid</p>
                  <p className="font-bold text-sm text-white mt-0.5">{classMembers.length}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Rata Nilai</p>
                  <p className="font-bold text-sm text-sky-300 mt-0.5">
                    {teacherAvgScore > 0 ? teacherAvgScore : '-'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('teacher')}
                  className="flex-1 py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
                >
                  Dashboard Guru
                </button>
                {onOpenPresentation && (
                  <button
                    type="button"
                    onClick={() => onOpenPresentation('p1')}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                    title="Tampilkan Slide Proyektor"
                  >
                    <MonitorPlay className="w-3.5 h-3.5 text-amber-300" />
                    <span>Proyektor</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-950/75 border border-sky-700/50 rounded-2xl p-5 min-w-[270px] backdrop-blur-md space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-sky-900/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-sky-900 text-sky-100 flex items-center justify-center font-bold text-sm ring-2 ring-amber-400/40 shrink-0">
                    {userProfile?.displayName?.[0] || 'S'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{userProfile?.displayName}</p>
                    <p className="text-xs text-amber-300 font-medium truncate">{levelTitle}</p>
                  </div>
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    title="Ubah nama profil"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Ubah Nama</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span>Poin XP</span>
                  <span className="font-bold text-amber-300 tabular-nums">{currentXP} / {nextLevelXP} XP</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                <div>
                  <div className="flex items-center justify-center gap-1 text-amber-400 font-bold text-sm sm:text-base">
                    <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>{userProfile?.streak || 1} Hr</span>
                  </div>
                  <p className="text-[11px] text-slate-300">Streak</p>
                </div>

                <div>
                  <div className="flex items-center justify-center gap-1 text-sky-300 font-bold text-sm sm:text-base">
                    <Trophy className="w-4 h-4 text-sky-400" />
                    <span>{progressList.filter((p) => p.completed).length} Bab</span>
                  </div>
                  <p className="text-[11px] text-slate-300">Tuntas</p>
                </div>

                <div>
                  <div className="flex items-center justify-center gap-1 text-emerald-300 font-bold text-sm sm:text-base">
                    <Award className="w-4 h-4 text-amber-300" />
                    <span>
                      {(['p1', 'p2', 'p3', 'p4'] as PertemuanId[]).filter((id) =>
                        isMeetingBadgeUnlocked(sessionProgressMap[id])
                      ).length}
                      /4
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">Lencana</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== KELAS SAYA & JALUR 4 PERTEMUAN ==================== */}
      <section className="space-y-4">
        {/* Class Code Banner (Student Join / Active Class Info) — Student Only (Teacher manages classes in Dashboard Guru) */}
        {!isGuru && (
          <>
            <div
              data-tour="student-join-class"
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-800 uppercase tracking-wider">
                  <Users className="w-4 h-4 text-sky-700" />
                  <span>Kelas Belajar Saya</span>
                </div>
                {joinedClass ? (
                  <div>
                    <h2 className="font-display font-extrabold text-lg text-slate-900">
                      {joinedClass.className}{' '}
                      <span className="font-mono text-sm text-sky-700">({joinedClass.classCode})</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Pengampu: <strong>{joinedClass.teacherName}</strong> · Progres Pertemuan 1–4 otomatis masuk ke rekap guru.
                    </p>
                  </div>
                ) : (
                  <div>
                    <h2 className="font-display font-bold text-base text-slate-900">
                      Masukkan Kode Kelas dari Guru agar kehadiran &amp; nilai Pertemuan 1–4 tercatat
                    </h2>
                    <p className="text-xs text-slate-500">
                      Semua materi Pertemuan 1–4 tetap bisa langsung dibuka tanpa menunggu kode kelas.
                    </p>
                  </div>
                )}
              </div>

              <div className="shrink-0">
                {joinedClass ? (
                  <button
                    type="button"
                    onClick={leaveJoinedClass}
                    className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Ganti / Keluar Kelas</span>
                  </button>
                ) : (
                  <form onSubmit={handleJoinClassSubmit} className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={classCodeInput}
                        onChange={(e) => setClassCodeInput(e.target.value.toUpperCase())}
                        placeholder="Kode (mis. HAJ401)"
                        maxLength={10}
                        className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 focus:border-sky-600 focus:outline-none text-xs font-mono font-bold uppercase text-slate-900 w-44"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={joiningClass || classCodeInput.trim().length < 4}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {joiningClass ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Memeriksa...</span>
                        </>
                      ) : (
                        <span>Gabung Kelas</span>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {(joinFeedback || classroomNotice) && (
              <div
                className={`px-4 py-3 rounded-2xl text-xs font-medium border ${
                  joinFeedback?.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                {joinFeedback?.text || classroomNotice}
              </div>
            )}

            <div data-tour="student-learning-journey" className="space-y-4">
              <LearningJourney
                sessionProgressMap={sessionProgressMap}
                onOpenMeeting={onOpenMeeting}
              />

              <AchievementsPanel
                sessionProgressMap={sessionProgressMap}
                studentName={userProfile?.displayName}
                onOpenMeeting={onOpenMeeting}
              />

              {/* Student Web Feedback & Critique Quick Banner */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                    <MessageSquarePlus className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-extrabold text-base text-slate-900">
                        Kotak Saran &amp; Kritik Pengembangan Web
                      </h3>
                      {unreadTeacherFeedbackCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold tabular-nums">
                          {unreadTeacherFeedbackCount} Catatan Baru dari Guru
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Beri penilaian bintang, sampaikan kritik tampilan/materi, laporkan kendala, atau usulkan fitur baru agar web ini makin baik.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('feedback')}
                  className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  <span>Tulis Saran &amp; Kritik</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {joinedClass && meetDocs.length > 0 && (
                <GMeetDocsSection
                  classCode={joinedClass.classCode}
                  classNameLabel={joinedClass.className}
                  canManage={false}
                  subtitle={`Dokumentasi dan tautan rekaman sesi Google Meet kelas ${joinedClass.className} dari guru pengampu.`}
                />
              )}
            </div>
          </>
        )}

        {/* 4-Meeting Pathway Cards (All Open) */}
        <div data-tour="student-4-meetings" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sky-700" />
              <span>
                {isGuru
                  ? 'Materi & Kontrol 4 Pertemuan Kelas (الحَجُّ وَالْعُمْرَةُ)'
                  : 'Jalur Pembelajaran 4 Pertemuan (الحَجُّ وَالْعُمْرَةُ)'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isGuru
                ? 'Pantau kehadiran kelas tiap pertemuan, buka ruang mengajar 4 langkah, atau tayangkan slide proyektor.'
                : 'Seluruh pertemuan terbuka — kehadiran, progres langkah & ketuntasan tercatat otomatis saat Anda belajar dan mengerjakan evaluasi.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {MEETINGS_CURRICULUM.map((m) => {
            const p = sessionProgressMap[m.id];
            const stepsDone = p?.completedSteps?.length || 0;
            const totalClassStudents = classMembers.length;
            const attendedStudents = classMembers.filter((mem) => mem.attendance?.[m.id]).length;
            const completedStudents = classMembers.filter((mem) => mem.completedSessions?.[m.id]).length;
            const meetingScores = classMembers
              .map((mem) => mem.scores?.[m.id])
              .filter((v): v is number => typeof v === 'number');
            const meetingClassAvg =
              meetingScores.length > 0
                ? Math.round(meetingScores.reduce((a, b) => a + b, 0) / meetingScores.length)
                : null;

            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                  !isGuru && p?.completed
                    ? 'bg-emerald-50/40 border-emerald-300'
                    : 'bg-white border-slate-200 hover:border-sky-500 hover:shadow-md'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-sky-700">
                      Pertemuan {m.meetingNumber}
                    </span>
                    {!isGuru && p?.completed ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tuntas</span>
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-500">{m.pagesRef}</span>
                    )}
                  </div>

                  <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                    {m.maharahLabel}
                  </h3>

                  <p className="font-arabic text-base font-bold text-amber-800 text-right">
                    {m.maharahArabic}
                  </p>

                  {isGuru ? (
                    <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-1 text-xs tabular-nums">
                      <div>
                        <p className="text-slate-400 text-[11px]">Hadir</p>
                        <p className="font-bold text-emerald-700">
                          {totalClassStudents > 0 ? `${attendedStudents}/${totalClassStudents}` : '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Rata Nilai</p>
                        <p className="font-bold text-sky-800">
                          {meetingClassAvg !== null ? meetingClassAvg : '-'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Tuntas</p>
                        <p className="font-bold text-slate-800">
                          {totalClassStudents > 0 ? `${completedStudents}/${totalClassStudents}` : '-'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-1 text-xs tabular-nums">
                      <div>
                        <p className="text-slate-400 text-[11px]">Presensi</p>
                        <p className={`font-bold ${p?.attended ? 'text-emerald-700' : 'text-slate-600'}`}>
                          {p?.attended ? 'Hadir' : 'Belum'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Langkah</p>
                        <p className="font-bold text-slate-800">{stepsDone}/4</p>
                      </div>
                      <div>
                        <p className="text-slate-400 text-[11px]">Nilai</p>
                        <p className="font-bold text-sky-800">
                          {p?.quizTaken ? p.quizScore : '-'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenMeeting(m.id)}
                    className="flex-1 py-2 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>
                      {isGuru ? 'Ruang Mengajar' : p?.completed ? 'Tinjau Pertemuan' : 'Buka Pertemuan'}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  {isGuru && onOpenPresentation && (
                    <button
                      type="button"
                      onClick={() => onOpenPresentation(m.id)}
                      title="Mode Presentasi Proyektor"
                      className="p-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 transition-colors cursor-pointer"
                    >
                      <MonitorPlay className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </section>

      {/* ==================== UNIFIED BERANDA MENU HUB ==================== */}
      <section data-tour="student-menu-hub" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-sky-700" />
              <span>{isGuru ? 'Direktori Materi & Media Mengajar' : 'Semua Menu Pembelajaran'}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isGuru
                ? 'Buka modul buku ajar, teater animasi, game kelas, atau alat bantu AI untuk demonstrasi di depan kelas.'
                : 'Pilih materi, media interaktif, game XP, atau fitur AI langsung dari satu tempat di Beranda.'}
            </p>
          </div>

          {/* Category Filter Segmented Control */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start md:self-auto">
            {[
              { id: 'all' as const, label: 'Semua Menu' },
              { id: 'maharah' as const, label: '4 Maharah' },
              { id: 'interaktif' as const, label: 'Game & Video' },
              { id: 'ai' as const, label: isGuru ? 'AI, Kamus & Guru' : 'AI & Kamus' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMenuFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  menuFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMenuItems.map((item) => {
            const Icon = item.icon;
            const isGuruCard = item.id === 'teacher';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-left p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 group ${
                  isGuruCard
                    ? 'bg-amber-50/70 border-amber-300 hover:border-amber-500 hover:shadow-md'
                    : 'bg-white border-slate-200 hover:border-sky-500 hover:shadow-md'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-700 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-sky-700">{item.subtitle}</p>
                    <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-sky-800 transition-colors mt-0.5">
                      {item.title}
                    </h3>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Mystery Gift & Interactive Quest Banner (Student Only) */}
      {!isGuru && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Mystery Gift Card */}
            <div
              onClick={handleClaimMystery}
              className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between ${
                mysteryClaimed
                  ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                  : 'bg-gradient-to-br from-amber-400 to-amber-500 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/20 hover:scale-[1.01]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    {mysteryClaimed ? 'Klaim Berhasil' : 'Kotak Misteri Harian'}
                  </span>
                  <Gift className={`w-5 h-5 ${mysteryClaimed ? 'text-amber-700' : 'text-slate-950'}`} />
                </div>
                <h3 className="font-display font-extrabold text-base mt-2">
                  {mysteryClaimed ? 'Hadiah +15 XP Telah Masuk!' : 'Klaim Bonus Hikmah & XP'}
                </h3>
                <p className="text-xs sm:text-sm mt-1 leading-relaxed">
                  {mysteryClaimed
                    ? 'Kembali besok untuk membuka kotak misteri kosakata baru berikutnya!'
                    : 'Ketuk untuk membuka kata mutiara harian dan dapatkan bonus 15 XP instan!'}
                </p>
              </div>

              <div className="mt-4 pt-2 border-t border-black/10 flex items-center justify-between text-xs font-bold">
                <span>{mysteryClaimed ? 'Sudah Diklaim Hari Ini' : 'Buka Sekarang'}</span>
                {mysteryClaimed ? <Check className="w-4 h-4 text-sky-700" /> : <ArrowRight className="w-4 h-4" />}
              </div>
            </div>

            {/* Quest 1: Video Animasi */}
            <div
              onClick={() => onNavigate('videos')}
              className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-sky-500 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-sky-700">Misi Teater Animasi</span>
                  <span className="font-bold text-amber-700 tabular-nums">+20 XP</span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 mt-2 group-hover:text-sky-800 transition-colors">
                  Kisah Umrah, Salim-Jamil &amp; Shalih
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Putar animasi cerita bersuara narator Arab &amp; taklukkan kuis tiap episode Maharah.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-sky-800">
                <span>Tonton Animasi</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Quest 2: Simulasi Chat Hiwar */}
            <div
              onClick={() => onNavigate('hiwar')}
              className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-sky-500 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-sky-700">Misi Maharah Kalam</span>
                  <span className="font-bold text-amber-700 tabular-nums">+25 XP</span>
                </div>
                <h3 className="font-display font-bold text-base text-slate-900 mt-2 group-hover:text-sky-800 transition-colors">
                  Roleplay Salim &amp; Jamil + Kartu Gambar
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Berlatih dialog liburan di Makkah-Madinah serta deskripsi lisan Masjid Nabawi &amp; Gua Hira.
                </p>
              </div>
              <div className="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-sky-800">
                <span>Mulai Roleplay</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Rotating Daily Mahfudzot / Hadits Audio Player */}
      <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50/60 border border-amber-300/60 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Hikmah & Mahfudzot Hari Ini</span>
            </span>
            <span className="text-xs text-amber-900/70 hidden sm:inline">• {currentQuote.source}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={nextQuote}
              className="p-1.5 rounded-lg text-amber-900 hover:bg-amber-200/60 transition-colors cursor-pointer text-xs flex items-center gap-1 font-bold"
              title="Ganti kata mutiara lain"
            >
              <RotateCw className="w-3.5 h-3.5 text-amber-800" />
              <span className="hidden sm:inline">Kutipan Lain</span>
            </button>

            <button
              onClick={() => speakArabic(currentQuote.arabic)}
              className="flex items-center gap-1.5 text-xs text-amber-950 bg-amber-200/80 hover:bg-amber-300 px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shadow-xs"
              title="Dengarkan pelafalan bahasa Arab"
            >
              <Volume2 className="w-4 h-4 text-amber-900" />
              <span>Dengarkan</span>
            </button>
          </div>
        </div>

        <div className="text-right my-3">
          <p className="font-arabic text-2xl sm:text-3xl text-slate-900 font-bold leading-loose">
            {currentQuote.arabic}
          </p>
        </div>

        <div className="mt-3 pt-2 border-t border-amber-200/60 space-y-1">
          <p className="text-xs font-semibold text-amber-900 italic font-mono">
            "{currentQuote.transliteration}"
          </p>
          <p className="text-xs sm:text-sm text-slate-800 font-medium">
            {currentQuote.meaning}
          </p>
        </div>
      </div>

      {/* Target Belajar Santri (Daily Goals) & Leaderboard (Student Only) */}
      {!isGuru && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Target Belajar Harian */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-sky-600" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Target Capaian Belajar Harian Santri
                </h3>
              </div>
              <span className="text-xs text-slate-500">Target Hari Ini</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Goal 1: Mufrodat */}
              <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-100 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-sky-800">
                    Target 1
                  </span>
                  <p className="font-display font-bold text-sm text-slate-900 mt-1">Hafalan Mufrodat</p>
                  <p className="text-xs text-slate-600 mt-0.5">5 kata dengan mnemonic</p>
                </div>
                <div className="mt-4 pt-2 border-t border-sky-100 flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-sky-800">{savedWords.length}/5 Kata</span>
                  <span className="text-xs text-sky-700 font-semibold">{savedWords.length >= 5 ? 'Tercapai' : `${Math.round((savedWords.length / 5) * 100)}%`}</span>
                </div>
              </div>

              {/* Goal 2: Nahwu Lab */}
              <div className="p-4 rounded-2xl bg-sky-50/40 border border-sky-100 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-sky-800">
                    Target 2
                  </span>
                  <p className="font-display font-bold text-sm text-slate-900 mt-1">Eksperimen Nahwu</p>
                  <p className="text-xs text-slate-600 mt-0.5">1 simulasi rumus visual</p>
                </div>
                <div className="mt-4 pt-2 border-t border-sky-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-sky-800">Lab Nahwu</span>
                  <span className="text-xs text-sky-700 font-semibold">Siap Diuji</span>
                </div>
              </div>

              {/* Goal 3: Kuis & Ujian */}
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-100 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-amber-800">
                    Target 3
                  </span>
                  <p className="font-display font-bold text-sm text-slate-900 mt-1">Uji Kompetensi</p>
                  <p className="text-xs text-slate-600 mt-0.5">1 evaluasi kuis harian</p>
                </div>
                <div className="mt-4 pt-2 border-t border-amber-100 flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-amber-800">{quizResults.length}/1 Kuis</span>
                  <span className="text-xs text-amber-700 font-semibold">{quizResults.length > 0 ? 'Tuntas' : '0%'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Papan Peringkat Santri (Leaderboard) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <h3 className="font-display font-bold text-base text-slate-900">
                  Peringkat Santri MA
                </h3>
              </div>
              <span className="text-xs text-slate-500">Pekan Ini</span>
            </div>

            <div className="space-y-2.5">
              {santriLeaderboard.map((s) => (
                <div
                  key={s.rank}
                  className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                    s.rank === 1
                      ? 'bg-amber-50/60 border-amber-200 text-amber-950 font-bold'
                      : 'bg-slate-50/60 border-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs tabular-nums ${
                      s.rank === 1 ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {s.rank}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900 leading-tight">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.madrasah}</p>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <span className="font-extrabold text-sky-800">{s.xp} XP</span>
                    <p className="text-xs text-amber-700 font-semibold">{s.badge}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-600 text-center pt-1 tabular-nums">
              Poin Anda saat ini: <strong className="text-sky-800">{currentXP} XP</strong>
            </p>
          </div>
        </div>
      )}

      {/* 4 Maharah Kurikulum Buku Ajar الحج والعمرة */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sky-600" />
              <span>Peta 4 Maharah: الحَجُّ وَالْعُمْرَةُ (Buku Ajar Semester Gasal MA)</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">Klik setiap kartu Maharah untuk membuka materi, latihan pemahaman, atau simulator kaidah</p>
          </div>
          <button
            onClick={() => onNavigate('qiraah')}
            className="text-xs font-bold text-sky-700 hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Buka Peta Manasik</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {chaptersMA.map((c) => (
            <div
              key={c.num}
              onClick={() => onNavigate(c.tabTarget)}
              className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-sky-500 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-amber-800">
                    Tahap {c.num} · {c.level}
                  </span>
                  <span className="font-arabic text-sky-800 text-lg font-bold">
                    {c.arab}
                  </span>
                </div>

                <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-sky-700 transition-colors">
                  {c.judul}
                </h3>

                <p className="text-xs sm:text-sm text-slate-600 mt-2 font-medium leading-relaxed">
                  Fokus Materi: <span className="text-slate-800">{c.fokus}</span>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium tabular-nums">{c.totalItems}</span>
                <span className="font-bold text-sky-700 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                  <span>Buka Modul</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Identitas Buku Ajar, Kata Pengantar & Daftar Rujukan (Hlm. 1–3 & 28) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Cover Buku Ajar (Hlm. 1) */}
          <div className="w-full md:w-52 shrink-0">
            <div className="rounded-2xl overflow-hidden border border-amber-300/80 bg-[#FAF4E8] shadow-sm">
              <img
                src={BOOK_METADATA.coverImage}
                alt={`Sampul ${BOOK_METADATA.title}`}
                className="w-full h-auto object-cover block"
              />
            </div>
            <p className="text-[11px] text-slate-500 text-center mt-2 font-medium">
              Hlm. 1 · Sampul Buku Ajar
            </p>
          </div>

          {/* Info Buku, Kata Pengantar, Daftar Isi & Daftar Rujukan */}
          <div className="flex-1 space-y-5 min-w-0">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-800">
                <span>Hlm. 1–3 &amp; 28</span>
                <span aria-hidden="true">·</span>
                <span>{BOOK_METADATA.dateLocation}</span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-slate-900 mt-1 flex flex-wrap items-baseline gap-2">
                <span>{BOOK_METADATA.title}</span>
                <span className="font-arabic text-2xl text-sky-800">{BOOK_METADATA.arabicTitle}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {BOOK_METADATA.subtitle} · Penyusun: <strong className="text-slate-900">{BOOK_METADATA.author}</strong> ({BOOK_METADATA.offering})
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Mata Kuliah <strong className="text-slate-700">{BOOK_METADATA.course}</strong> · Dosen Pengampu: <strong className="text-slate-700">{BOOK_METADATA.lecturer}</strong>
              </p>
            </div>

            <div className="bg-[#FAF4E8]/70 rounded-2xl border border-amber-200/70 p-4 space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                Kata Pengantar (Hlm. 2)
              </p>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {BOOK_METADATA.kataPengantar}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200/80 p-4 space-y-2.5 bg-slate-50/50">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                  Daftar Isi 4 Maharah (Hlm. 3)
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {BOOK_METADATA.daftarIsi.map((item) => (
                    <li key={item.label} className="flex items-start justify-between gap-2">
                      <span className="font-medium leading-snug">{item.label}</span>
                      <span className="font-bold text-sky-700 shrink-0 tabular-nums">{item.pages}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200/80 p-4 space-y-2.5 bg-slate-50/50">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Daftar Rujukan (Hlm. 28)
                </p>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
                  {BOOK_METADATA.daftarRujukan.map((ref) => (
                    <li key={ref} className="leading-relaxed">
                      {ref}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Copyright Attribution */}
      <div className="text-center text-xs text-slate-400 pt-2">
        Al-Bayan • Buku Ajar الحج والعمرة Madrasah Aliyah Semester Gasal • Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil
      </div>
    </div>
  );
};
