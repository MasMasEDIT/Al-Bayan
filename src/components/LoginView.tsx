import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import {
  GraduationCap,
  BookOpenCheck,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  BookOpen,
  UserPlus,
  LogIn,
  Mail,
  Lock,
  User,
  School,
  Eye,
  EyeOff,
  Loader2,
  Star,
  ChevronRight,
  Compass,
  Gamepad2,
  Film,
  Layers,
  BotMessageSquare,
} from 'lucide-react';

// Editorial generated assets
import heroMentoringImg from '../assets/images/teacher_student_mentoring_1795972879852.jpg';
import studyGroupImg from '../assets/images/madrasah_arabic_study_1795972878643.jpg';
import makkahArchImg from '../assets/images/makkah_arch_horizon_1795972879411.jpg';

const GeometricSunburst: React.FC<{ className?: string }> = ({ className = 'w-12 h-12 text-amber-400' }) => (
  <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
    <path d="M32 2l5.2 14.8L50.8 7.6 43.2 21.8l15.6-.8-11.2 11 11.2 11-15.6-.8 7.6 14.2-13.6-9.2L32 62l-5.2-14.8-13.6 9.2 7.6-14.2-15.6.8 11.2-11-11.2-11 15.6.8L13.2 7.6l13.6 9.2z" />
  </svg>
);

const FourPointStar: React.FC<{ className?: string }> = ({ className = 'w-5 h-5 text-amber-400' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9-7.9-2.6 7.9-2.6z" />
  </svg>
);

export const LoginView: React.FC = () => {
  const {
    signInWithGoogle,
    registerWithEmail,
    loginWithEmail,
    loginError,
    clearLoginError,
    authSubmitting,
    loading,
    selectedLoginRole,
    setSelectedLoginRole,
    pendingObserverInvite,
  } = useAuth();

  const [activeTabRole, setActiveTabRole] = useState<UserRole>(
    pendingObserverInvite ? 'observer' : selectedLoginRole || 'siswa'
  );
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [activeMaharahIdx, setActiveMaharahIdx] = useState<number>(0);

  React.useEffect(() => {
    if (pendingObserverInvite) {
      setActiveTabRole('observer');
      setSelectedLoginRole('observer');
    }
  }, [pendingObserverInvite]);

  // Registration & login form state
  const [fullName, setFullName] = useState<string>('');
  const [schoolName, setSchoolName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleRoleSelect = (role: UserRole) => {
    setActiveTabRole(role);
    setSelectedLoginRole(role);
    setLocalError(null);
    clearLoginError();
  };

  const handleAuthModeChange = (mode: 'register' | 'login') => {
    setAuthMode(mode);
    setLocalError(null);
    clearLoginError();
  };

  const scrollToAuth = (mode?: 'register' | 'login', role?: UserRole) => {
    if (mode) setAuthMode(mode);
    if (role) {
      setActiveTabRole(role);
      setSelectedLoginRole(role);
    }
    const el = document.getElementById('akses-masuk');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearLoginError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setLocalError('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    if (authMode === 'register') {
      if (fullName.trim().length < 2) {
        setLocalError('Masukkan nama lengkap Anda (minimal 2 huruf).');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi kata sandi tidak cocok.');
        return;
      }

      await registerWithEmail({
        name: fullName.trim(),
        email: trimmedEmail,
        password,
        role: activeTabRole,
        schoolName: schoolName.trim() || 'Madrasah Aliyah',
      });
    } else {
      await loginWithEmail({
        email: trimmedEmail,
        password,
        role: activeTabRole,
      });
    }
  };

  const handleGoogleLogin = async () => {
    setLocalError(null);
    clearLoginError();
    await signInWithGoogle(activeTabRole);
  };

  const displayedError = localError || loginError;
  const isBusy = loading || authSubmitting;

  const maharahList = [
    {
      num: '01',
      title: "Maharah Istima' & Mufrodat",
      arabic: 'مَهَارَةُ الْاِسْتِمَاعِ',
      desc: 'Simak audio pelafalan penutur dan kuasai 22 kosakata inti perjalanan umrah dari Bandara Juanda, Miqat, hingga Makkah (Halaman 4–7).',
    },
    {
      num: '02',
      title: 'Maharah Kalam & Kartu Gambar',
      arabic: 'مَهَارَةُ الْكَلَامِ',
      desc: 'Latih percakapan Salim & Jamil serta praktik bercerita lisan dari 4 kartu gambar Masjid Nabawi, Ka\'bah, dan Gua Hira (Halaman 8–12).',
    },
    {
      num: '03',
      title: "Maharah Qira'ah & Peta Manasik",
      arabic: 'مَهَارَةُ الْقِرَاءَةِ',
      desc: 'Eksplorasi 4 teks bacaan berharakat jelas lengkap dengan latihan pemahaman, koreksi Benar/Salah, dan Peta Manasik 6 tahap (Halaman 13–18).',
    },
    {
      num: '04',
      title: "Maharah Kitabah & Anwa'ul Khabar",
      arabic: 'الْكِتَابَةُ وَأَنْوَاعُ الْخَبَرِ',
      desc: 'Praktik menyusun paragraf kisah Shalih, simulator 5 jenis khabar kata "الْحَاجُّ", serta game merangkai huruf (Halaman 19–27).',
    },
  ];

  const featureCards = [
    {
      title: 'Flashcard Mnemonic',
      subtitle: 'Hafalan Cepat Hlm. 5–20',
      desc: 'Kartu bolak-balik berharakat jelas dengan audio pelafalan dan pengingat cepat kosakata Haji & Umrah.',
      icon: BookOpen,
      accent: 'bg-sky-100 text-sky-900',
    },
    {
      title: 'Peta Petualangan Manasik',
      subtitle: '6 Tahap Miqat ke Madinah',
      desc: 'Peta visual berurutan dari Niat Ihram di Miqat, Thawaf, Sa\'i, Wukuf Arafah, Muzdalifah, hingga Tahallul.',
      icon: Compass,
      accent: 'bg-amber-100 text-amber-900',
    },
    {
      title: 'Teater Cerita Animasi',
      subtitle: 'Audio-Visual 4 Maharah',
      desc: 'Panggung cerita bergerak dilengkapi teks Arab Naskh jernih, transliterasi, dan kuis pemahaman.',
      icon: Film,
      accent: 'bg-sky-100 text-sky-900',
    },
    {
      title: "Simulator Anwa'ul Khabar",
      subtitle: 'Kaidah Hlm. 23–27',
      desc: 'Uji coba langsung Khabar Mufrad, Jumlah Ismiyyah dengan Dhamir Rabith, Jumlah Fi\'liyyah, dan Syibhul Jumlah.',
      icon: Layers,
      accent: 'bg-amber-100 text-amber-900',
    },
    {
      title: 'Arena Game Edukatif',
      subtitle: 'Tantangan XP Harian',
      desc: 'Bermain Tebak Cepat Mufrodat, Susun Paragraf Shalih, Sortir Khabar, serta Merangkai Huruf Arab.',
      icon: Gamepad2,
      accent: 'bg-sky-100 text-sky-900',
    },
    {
      title: 'Portal Guru & Tutor AI',
      subtitle: 'Silabus & Bank Soal',
      desc: 'Dilengkapi RPP Kompetensi Dasar 4 Maharah, Generator Soal AI Gemini, dan pendamping belajar Ustadz Al-Bayan.',
      icon: BotMessageSquare,
      accent: 'bg-amber-100 text-amber-900',
    },
  ];

  return (
    <div className="min-h-screen bg-[#07111e] text-slate-100 flex flex-col selection:bg-amber-400 selection:text-slate-950">
      {/* ==================== SECTION 1: CRISP WHITE CURVED TOP HERO ==================== */}
      <section className="bg-white text-slate-900 rounded-b-[2.5rem] md:rounded-b-[4rem] shadow-2xl relative overflow-hidden pt-5 pb-12 md:pb-16 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Dark Rounded Pill Top Navigation Bar (3-Zone Contract) */}
          <header className="bg-[#0a1322] text-white rounded-full px-5 sm:px-7 py-3 flex items-center justify-between gap-6 shadow-lg shadow-slate-900/15 max-w-4xl mx-auto">
            {/* Zone 1: Single-line Brand Wordmark */}
            <a href="#top" className="flex items-center gap-2 font-display font-extrabold text-base sm:text-lg tracking-tight whitespace-nowrap shrink-0">
              <span className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-arabic text-lg leading-none">
                ب
              </span>
              <span>AL-BAYAN</span>
            </a>

            {/* Zone 2: Concise single-line navigation links */}
            <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-200">
              <a href="#tentang" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
                Tentang
              </a>
              <a href="#maharah" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
                4 Maharah
              </a>
              <a href="#fitur" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
                Fitur Belajar
              </a>
              <a href="#testimoni" className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0">
                Testimoni
              </a>
            </nav>

            {/* Zone 3: 1 Primary Action */}
            <button
              type="button"
              onClick={() => scrollToAuth('register')}
              className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buat Akun
            </button>
          </header>

          {/* Hero Center Headline */}
          <div className="relative text-center max-w-3xl mx-auto mt-10 md:mt-12">
            <div className="hidden sm:block absolute -left-8 -top-3">
              <GeometricSunburst className="w-12 h-12 text-amber-400" />
            </div>

            <p className="text-xs sm:text-sm font-semibold text-sky-700 tracking-wide mb-2">
              Buku Ajar Madrasah Aliyah Semester Gasal · Karya Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#09111e] tracking-tight leading-[1.12] text-balance">
              Menguasai Bahasa Arab Melalui Pembelajaran Interaktif
            </h1>
          </div>

          {/* 3-Column Hero Split Composition */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center mt-8 md:mt-10 max-w-5xl mx-auto">
            {/* Left Info & Action */}
            <div className="md:col-span-4 space-y-4 text-center md:text-left order-2 md:order-1">
              <p className="text-sm text-slate-600 leading-relaxed font-medium">
                Kuasai tema <span className="font-arabic font-bold text-slate-900 text-base">الحَجُّ وَالْعُمْرَةُ</span> (Haji &amp; Umrah) secara menyenangkan lewat flashcard, video cerita animasi, game interaktif, serta bimbingan AI.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                <button
                  type="button"
                  onClick={() => scrollToAuth('register', 'siswa')}
                  className="px-4 py-2.5 rounded-full border border-slate-300 hover:border-slate-900 text-slate-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Daftar Siswa / Guru
                </button>
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="px-4 py-2.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Masuk Akun
                </button>
              </div>
            </div>

            {/* Center Focal Arched Image + Floating Pill Actions */}
            <div className="md:col-span-4 order-1 md:order-2 relative flex flex-col items-center">
              <div className="relative w-full max-w-[290px] aspect-[4/4.2] rounded-t-full rounded-b-3xl overflow-hidden border border-slate-200 shadow-xl bg-slate-100">
                <img
                  src={heroMentoringImg}
                  alt="Guru membimbing siswa belajar kaidah bahasa Arab secara digital"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111e]/80 via-transparent to-transparent" />

                {/* Floating Action Buttons matching reference */}
                <div className="absolute bottom-3.5 inset-x-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollToAuth('register')}
                    className="flex-1 py-2 px-3 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs text-center shadow-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Buat Akun
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('login')}
                    className="flex-1 py-2 px-3 rounded-full bg-slate-950/75 hover:bg-slate-950 text-white border border-white/25 font-semibold text-xs text-center backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Masuk
                  </button>
                </div>
              </div>
            </div>

            {/* Right Curriculum Metric Callout */}
            <div className="md:col-span-4 text-center md:text-right space-y-1.5 order-3">
              <div className="inline-flex items-center gap-1 text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                4 Maharah
              </p>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                Istima&apos;, Kalam, Qira&apos;ah &amp; Kitabah Lengkap
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 2: FLOATING STATS BAR ==================== */}
      <section className="px-4 sm:px-8 pt-10 pb-8 max-w-5xl mx-auto w-full">
        <div className="rounded-3xl bg-white/[0.06] border border-white/10 px-6 py-6 sm:px-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center backdrop-blur-sm">
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">22+</p>
            <p className="text-xs text-slate-300 mt-1">Kosakata Haji &amp; Umrah</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">4</p>
            <p className="text-xs text-slate-300 mt-1">Maharah Terpadu MA</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">6</p>
            <p className="text-xs text-slate-300 mt-1">Tahap Peta Manasik</p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-white tabular-nums">4+</p>
            <p className="text-xs text-slate-300 mt-1">Game &amp; Simulator Kaidah</p>
          </div>
        </div>
        <p className="text-center text-xs sm:text-sm text-slate-300 mt-4 max-w-xl mx-auto">
          Materi resmi terstruktur untuk siswa dan guru Madrasah Aliyah dengan penyimpanan progres pribadi di Firebase Firestore.
        </p>
      </section>

      {/* ==================== SECTION 3: SPLIT EDITORIAL SHOWCASE ==================== */}
      <section id="tentang" className="px-4 sm:px-8 py-12 max-w-5xl mx-auto w-full space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-start gap-2">
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-tight text-balance">
                Mengubah Belajar Jadi Pengalaman Menyenangkan
              </h2>
              <FourPointStar className="w-6 h-6 text-amber-400 shrink-0 mt-1" />
            </div>
          </div>
          <div className="md:col-span-6">
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Belajar kosakata dan tata bahasa Arab sering terasa kaku jika hanya membaca buku teks. Al-Bayan menghadirkan materi{' '}
              <span className="font-arabic font-bold text-amber-300 text-base">الحَجُّ وَالْعُمْرَةُ</span>{' '}
              dengan visual interaktif, audio penutur, simulasi percakapan, serta latihan merangkai kalimat agar siswa mudah memahami sekaligus siap praktik.
            </p>
          </div>
        </div>

        {/* 2 Visual Cards Side-by-Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-[4/3] bg-slate-900">
            <img
              src={studyGroupImg}
              alt="Siswa Madrasah Aliyah berdiskusi menggunakan buku ajar dan tablet"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <p className="text-xs font-semibold text-sky-300">Pembelajaran Aktif Siswa</p>
              <h3 className="font-display text-base sm:text-lg font-bold text-white mt-0.5">
                Diskusi Mufrodat, Hiwar Salim &amp; Jamil
              </h3>
            </div>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-[4/3] bg-slate-900">
            <img
              src={makkahArchImg}
              alt="Arsitektur marmer lengkung dan halaman Masjid yang cerah"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <p className="text-xs font-semibold text-amber-300">Konteks Ibadah Nyata</p>
              <h3 className="font-display text-base sm:text-lg font-bold text-white mt-0.5">
                Simulasi Perjalanan Miqat hingga Madinah
              </h3>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 4: NUMBERED 4 MAHARAH PANEL ("Materi [4 Maharah]") ==================== */}
      <section id="maharah" className="px-4 sm:px-8 py-8 max-w-5xl mx-auto w-full">
        <div className="rounded-3xl bg-[#0d1728] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex flex-wrap items-center gap-2">
                <span>Materi</span>
                <span className="bg-amber-400 text-slate-950 px-3 py-0.5 rounded-lg">4 Maharah</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
                Pilih tahapan kemahiran bahasa Arab di bawah ini untuk meninjau fokus halaman buku ajar.
              </p>
            </div>
            <GeometricSunburst className="w-10 h-10 text-amber-400 hidden sm:block" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: 4 Numbered Interactive Rows */}
            <div className="lg:col-span-5 space-y-2.5">
              {maharahList.map((m, idx) => {
                const isSelected = idx === activeMaharahIdx;
                return (
                  <button
                    key={m.num}
                    type="button"
                    onClick={() => setActiveMaharahIdx(idx)}
                    className={`w-full text-left px-4 py-3.5 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-full bg-white text-slate-950 font-display font-extrabold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {m.num}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate">{m.title}</p>
                      <p className="font-arabic text-sm text-sky-300 leading-normal">{m.arabic}</p>
                    </div>
                  </button>
                );
              })}

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 text-xs sm:text-sm text-slate-200 leading-relaxed mt-3">
                {maharahList[activeMaharahIdx].desc}
              </div>
            </div>

            {/* Center Visual */}
            <div className="lg:col-span-4">
              <div className="h-full min-h-[240px] rounded-2xl overflow-hidden border border-white/10 relative">
                <img
                  src={heroMentoringImg}
                  alt="Pendampingan belajar bahasa Arab"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              </div>
            </div>

            {/* Right 2 Action Cards */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-3">
              <button
                type="button"
                onClick={() => scrollToAuth('register', 'guru')}
                className="flex-1 p-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/15 text-left flex flex-col justify-between transition-colors cursor-pointer group"
              >
                <span className="font-display font-bold text-base text-white">Portal Khusus Guru</span>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs text-slate-300">Silabus &amp; Generator Soal</span>
                  <span className="w-8 h-8 rounded-full bg-white text-slate-950 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToAuth('register', 'siswa')}
                className="flex-1 p-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-left flex flex-col justify-between transition-colors cursor-pointer group"
              >
                <span className="font-display font-extrabold text-base text-slate-950">Mulai Belajar Siswa</span>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs font-semibold text-slate-900">Buat Akun Gratis</span>
                  <span className="w-8 h-8 rounded-full bg-slate-950 text-amber-300 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 5: VALUES DIVIDER ==================== */}
      <section className="px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full">
        <div className="border-y border-white/15 py-5 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-sm sm:text-lg font-display font-bold text-white tracking-wide">
          <span>Istima&apos;</span>
          <FourPointStar className="w-4 h-4 text-amber-400" />
          <span>Kalam</span>
          <FourPointStar className="w-4 h-4 text-sky-400" />
          <span>Qira&apos;ah</span>
          <FourPointStar className="w-4 h-4 text-amber-400" />
          <span>Kitabah</span>
        </div>
      </section>

      {/* ==================== SECTION 6: 6 CRISP WHITE CARDS IN DARK PANEL ("Kenali [Fitur Unggulan]") ==================== */}
      <section id="fitur" className="px-4 sm:px-8 py-10 max-w-5xl mx-auto w-full">
        <div className="rounded-3xl bg-[#0d1728] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex flex-wrap items-center gap-2">
              <span>Kenali</span>
              <span className="bg-amber-400 text-slate-950 px-3 py-0.5 rounded-lg">Fitur Unggulan</span>
            </h2>
            <span className="text-xs sm:text-sm text-sky-300 font-medium">Semua langsung aktif setelah daftar akun</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featureCards.map((card, i) => {
              const Icon = card.icon;
              return (
                <div
                  key={i}
                  className="bg-white text-slate-900 rounded-2xl p-5 flex flex-col justify-between gap-3 border border-slate-200 hover:border-sky-400 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                        {card.title}
                      </h3>
                      <p className="text-xs font-semibold text-sky-700 mt-0.5">{card.subtitle}</p>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== SECTION 7: TESTIMONIALS ==================== */}
      <section id="testimoni" className="px-4 sm:px-8 py-8 max-w-5xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-amber-400 text-slate-950 font-display font-extrabold flex items-center justify-center text-xs shrink-0">
                TIM
              </div>
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-white">Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</h4>
                <p className="text-xs text-amber-300">Tim Pengembang &amp; Penyusun الحَجُّ وَالْعُمْرَةُ</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              &ldquo;Dengan menggabungkan teks buku ajar resmi, audio pelafalan jernih, simulasi Anwa&apos;ul Khabar, dan permainan XP, siswa Madrasah Aliyah jauh lebih bersemangat menguasai keempat maharah.&rdquo;
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-sky-400 text-slate-950 font-display font-extrabold flex items-center justify-center text-sm shrink-0">
                AF
              </div>
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-white">Ahmad Fauzi</h4>
                <p className="text-xs text-sky-300">Siswa Madrasah Aliyah</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              &ldquo;Huruf Arabnya sangat jelas dibaca, harakatnya tidak bertumpuk, dan game menyusun paragraf Shalih serta Peta Manasik membuat persiapan ulangan jauh lebih cepat dipahami.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 8: CONVERSION & REGISTRATION / LOGIN CARD ==================== */}
      <section id="akses-masuk" className="px-4 sm:px-8 py-12 max-w-5xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Callout */}
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Akses Akun Pribadi
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight text-balance">
              Siap Memulai Belajar Hari Ini?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Buat akun baru sebagai <strong className="text-white">Siswa</strong> maupun <strong className="text-amber-300">Guru</strong> menggunakan email atau langsung masuk dengan Akun Google. Semua hafalan kata dan skor kuis tersimpan aman per pengguna.
            </p>
            <div className="flex items-center gap-2 text-xs text-sky-300 pt-1">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Data belajar terisolasi aman di Firebase Firestore</span>
            </div>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-7 bg-[#0d1728] rounded-3xl border border-sky-500/30 shadow-2xl p-6 sm:p-8">
            {pendingObserverInvite && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-950/70 border border-emerald-400/50 text-emerald-100 text-xs space-y-1">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>Undangan Dosen Pengampu / Observer Terdeteksi ({pendingObserverInvite})</span>
                </p>
                <p className="text-emerald-100/90 leading-relaxed">
                  Silakan masuk dengan Akun Google atau Email pada peran <strong>Dosen / Observer</strong> di bawah ini untuk langsung mengamati kelas secara otomatis.
                </p>
              </div>
            )}

            {/* Role Selector Tabs (Siswa vs Guru vs Dosen/Observer) */}
            <div className="mb-5">
              <p className="text-xs font-semibold text-sky-200 mb-2.5 uppercase tracking-wider">
                Pilih Peran Akun
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-1.5 bg-slate-950/70 rounded-2xl border border-sky-900/50">
                <button
                  type="button"
                  onClick={() => handleRoleSelect('siswa')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    activeTabRole === 'siswa'
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-lg border border-sky-300/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <GraduationCap className={`w-4 h-4 shrink-0 ${activeTabRole === 'siswa' ? 'text-amber-300' : 'text-slate-400'}`} />
                  <div className="text-left">
                    <div className="leading-tight">Akses Siswa</div>
                    <div className="font-arabic text-[11px] font-normal opacity-90">طَالِبٌ / طَالِبَةٌ</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleRoleSelect('guru')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    activeTabRole === 'guru'
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-lg border border-amber-200 font-extrabold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <BookOpenCheck className={`w-4 h-4 shrink-0 ${activeTabRole === 'guru' ? 'text-slate-950' : 'text-slate-400'}`} />
                  <div className="text-left">
                    <div className="leading-tight">Akses Guru</div>
                    <div className="font-arabic text-[11px] font-normal opacity-90">مُعَلِّمٌ / أُسْتَاذٌ</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleRoleSelect('observer')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    activeTabRole === 'observer'
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 shadow-lg border border-emerald-200 font-extrabold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Eye className={`w-4 h-4 shrink-0 ${activeTabRole === 'observer' ? 'text-slate-950' : 'text-slate-400'}`} />
                  <div className="text-left">
                    <div className="leading-tight">Dosen / Observer</div>
                    <div className="font-arabic text-[11px] font-normal opacity-90">مُشْرِفٌ / مُرَاقِبٌ</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Auth Mode Switcher: Buat Akun Baru vs Sudah Punya Akun */}
            <div className="flex rounded-xl bg-slate-950/70 p-1 border border-slate-800 mb-5">
              <button
                type="button"
                onClick={() => handleAuthModeChange('register')}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4 text-amber-300" />
                <span>Buat Akun Baru</span>
              </button>
              <button
                type="button"
                onClick={() => handleAuthModeChange('login')}
                className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="w-4 h-4 text-sky-300" />
                <span>Sudah Punya Akun</span>
              </button>
            </div>

            {/* Error Banner */}
            {displayedError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/50 text-rose-100 text-xs sm:text-sm">
                <p className="font-bold">Perhatian:</p>
                <p className="mt-0.5 leading-relaxed">{displayedError}</p>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmitForm} className="space-y-4">
              {authMode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        Nama Lengkap{' '}
                        {activeTabRole === 'siswa'
                          ? 'Siswa'
                          : activeTabRole === 'guru'
                            ? 'Guru'
                            : 'Dosen / Observer'}
                      </span>
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={
                        activeTabRole === 'siswa'
                          ? 'cth: Ahmad Fauzi'
                          : activeTabRole === 'guru'
                            ? 'cth: Diko Saputra, M.Pd.'
                            : 'cth: Moh. Fery Fauzi, S.Pd., M.Pd.I.'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                      <School className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {activeTabRole === 'observer'
                          ? 'Prodi / Instansi (Opsional)'
                          : 'Asal Madrasah (Opsional)'}
                      </span>
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder={
                        activeTabRole === 'observer'
                          ? 'cth: Pendidikan Bahasa Arab'
                          : 'cth: MAN 1 Model'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-sky-400" />
                  <span>Alamat Email</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    activeTabRole === 'siswa'
                      ? 'siswa@madrasah.sch.id'
                      : activeTabRole === 'guru'
                        ? 'guru@madrasah.sch.id'
                        : 'dosen@kampus.ac.id'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                />
              </div>

              <div className={authMode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : ''}>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-sky-400" />
                    <span>Kata Sandi (min. 6 karakter)</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authMode === 'register' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Ulangi Kata Sandi</span>
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang kata sandi"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className={`w-full py-3.5 px-4 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-lg ${
                  activeTabRole === 'guru'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-amber-500/20'
                    : activeTabRole === 'observer'
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-slate-950 shadow-emerald-500/20'
                      : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sky-900/40'
                }`}
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses Akun...</span>
                  </>
                ) : authMode === 'register' ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>
                      Buat Akun{' '}
                      {activeTabRole === 'siswa'
                        ? 'Siswa'
                        : activeTabRole === 'guru'
                          ? 'Guru'
                          : 'Dosen / Observer'}{' '}
                      Baru
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>
                      Masuk sebagai{' '}
                      {activeTabRole === 'siswa'
                        ? 'Siswa'
                        : activeTabRole === 'guru'
                          ? 'Guru'
                          : 'Dosen / Observer'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-slate-800" />
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Atau dengan Akun Google
              </span>
              <div className="flex-1 h-px bg-slate-800" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isBusy}
              className="w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-3 bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>
                Masuk / Daftar dengan Google (
                {activeTabRole === 'siswa'
                  ? 'Siswa'
                  : activeTabRole === 'guru'
                    ? 'Guru'
                    : 'Dosen / Observer'}
                )
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 9: WARM GOLD CURVED FOOTER ==================== */}
      <footer className="bg-amber-400 text-slate-950 rounded-t-[2.5rem] md:rounded-t-[3.5rem] mt-6 pt-10 pb-8 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-950/15">
            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center gap-2 font-display font-extrabold text-xl text-slate-950">
                <span>AL-BAYAN</span>
                <span className="font-arabic text-2xl">الْبَيَان</span>
              </div>
              <p className="text-sm font-medium text-slate-900 leading-relaxed max-w-sm">
                Media belajar Bahasa Arab Madrasah Aliyah Semester Gasal bertema الحَجُّ وَالْعُمْرَةُ untuk Siswa dan Guru.
              </p>
            </div>

            <div className="md:col-span-2 space-y-1.5 text-xs sm:text-sm">
              <h4 className="font-display font-bold text-slate-950">4 Maharah</h4>
              <p className="font-medium text-slate-800">Istima&apos;</p>
              <p className="font-medium text-slate-800">Kalam</p>
              <p className="font-medium text-slate-800">Qira&apos;ah</p>
              <p className="font-medium text-slate-800">Kitabah</p>
            </div>

            <div className="md:col-span-3 space-y-1.5 text-xs sm:text-sm">
              <h4 className="font-display font-bold text-slate-950">Modul Belajar</h4>
              <p className="font-medium text-slate-800">Peta Manasik &amp; Qira&apos;ah</p>
              <p className="font-medium text-slate-800">Lab Anwa&apos;ul Khabar</p>
              <p className="font-medium text-slate-800">Teater Animasi Cerita</p>
              <p className="font-medium text-slate-800">Game Edukatif &amp; AI</p>
            </div>

            <div className="md:col-span-2 space-y-1.5 text-xs sm:text-sm">
              <h4 className="font-display font-bold text-slate-950">Tim Pengembang</h4>
              <p className="font-bold text-slate-950">Diko Saputra</p>
              <p className="font-bold text-slate-950">Akmalu Syauqi</p>
              <p className="font-bold text-slate-950">Muhammad Khalil</p>
              <p className="font-medium text-slate-800">Madrasah Aliyah · 2026</p>
            </div>
          </div>

          <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-bold text-slate-900">
            <span>Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil · Buku Ajar الحَجُّ وَالْعُمْرَةُ</span>
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Firebase Auth &amp; Firestore Terintegrasi</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
