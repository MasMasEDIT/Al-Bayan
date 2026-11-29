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
} from 'lucide-react';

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
  } = useAuth();

  const [activeTabRole, setActiveTabRole] = useState<UserRole>(selectedLoginRole || 'siswa');
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');

  // Form states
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

  return (
    <div className="min-h-screen bg-[#07172b] text-slate-100 flex flex-col justify-between relative overflow-hidden selection:bg-amber-500 selection:text-slate-950">
      {/* Ambient Backdrop */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(56,189,248,0.22),transparent)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_90%,rgba(217,119,6,0.12),transparent_60%)] pointer-events-none" />
      <div className="absolute top-0 left-0 w-72 h-72 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-amber-600/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <header className="relative z-10 border-b border-sky-900/40 backdrop-blur-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-amber-500/20">
              <span className="font-arabic text-2xl leading-none">ب</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg text-white tracking-tight">
                  AL-BAYAN
                </span>
                <span className="text-amber-400 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-950/60 border border-amber-500/30">
                  MA XII · الحج والعمرة
                </span>
              </div>
              <p className="text-[11px] text-sky-300/80 font-medium tracking-wide">
                Madrasah Aliyah Semester Gasal • Disusun oleh Diko Saputra
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-400/40 px-3 py-1.5 rounded-full shadow-xs">
              <span>© DikoSaputra</span>
            </div>
            <div className="hidden md:flex items-center gap-2 text-xs text-sky-200/80 border border-sky-800/60 px-3 py-1.5 rounded-full bg-sky-950/40">
              <span>Tahun Ajaran 2026</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 py-8 md:py-12 w-full flex-1 flex flex-col items-center justify-center">
        {/* Hero Title Section (Tanpa Basmalah) */}
        <div className="text-center max-w-3xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-950/70 border border-sky-400/30 text-sky-200 text-xs font-semibold mb-4 backdrop-blur-md shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Media Pembelajaran Bahasa Arab Terpadu · Buku Ajar الحَجُّ وَالْعُمْرَةُ</span>
          </div>

          <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Belajar Bahasa Arab:{' '}
            <span className="font-arabic text-amber-300 inline-block">الحَجُّ وَالْعُمْرَةُ</span>
          </h1>
          <p className="mt-3 text-slate-300 text-xs sm:text-sm max-w-2xl mx-auto leading-relaxed">
            Kuasai 4 Maharah Bahasa Arab (Istima&apos;, Kalam, Qira&apos;ah, Kitabah &amp; Anwa&apos;ul Khabar) secara interaktif melalui Peta Manasik, Animasi Kisah Umrah, dan Game Edukatif.
          </p>
        </div>

        {/* Dual Role Registration / Sign-In Card */}
        <div className="w-full max-w-xl bg-slate-900/90 rounded-3xl border border-sky-600/30 shadow-2xl shadow-black/80 backdrop-blur-xl p-6 sm:p-8">
          {/* Role Selector Tabs (Siswa vs Guru) */}
          <div className="mb-5">
            <p className="text-xs font-semibold text-sky-200/90 mb-2.5 text-center uppercase tracking-wider">
              1. Pilih Peran Akun:
            </p>
            <div className="grid grid-cols-2 gap-3 p-1.5 bg-slate-950/70 rounded-2xl border border-sky-900/50">
              {/* Tab Siswa */}
              <button
                type="button"
                onClick={() => handleRoleSelect('siswa')}
                className={`py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                  activeTabRole === 'siswa'
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-900/50 border border-sky-300/40'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <GraduationCap className={`w-4 h-4 ${activeTabRole === 'siswa' ? 'text-amber-300' : 'text-slate-400'}`} />
                <div className="text-left">
                  <div className="leading-tight">Akses Siswa</div>
                  <div className="text-[10px] font-normal opacity-80">طَالِبٌ / طَالِبَةٌ</div>
                </div>
              </button>

              {/* Tab Guru */}
              <button
                type="button"
                onClick={() => handleRoleSelect('guru')}
                className={`py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                  activeTabRole === 'guru'
                    ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-slate-950 shadow-lg shadow-amber-900/50 border border-amber-300/40 font-extrabold'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <BookOpenCheck className={`w-4 h-4 ${activeTabRole === 'guru' ? 'text-slate-950' : 'text-slate-400'}`} />
                <div className="text-left">
                  <div className="leading-tight">Akses Guru</div>
                  <div className="text-[10px] font-normal opacity-85">مُعَلِّمٌ / أُسْتَاذٌ</div>
                </div>
              </button>
            </div>
          </div>

          {/* Auth Mode Switcher: Buat Akun Baru vs Masuk Akun */}
          <div className="flex rounded-xl bg-slate-950/70 p-1 border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => handleAuthModeChange('register')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                authMode === 'register'
                  ? 'bg-sky-800/80 text-white border border-sky-500/40 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-300" />
              <span>Buat Akun Baru</span>
            </button>
            <button
              type="button"
              onClick={() => handleAuthModeChange('login')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                authMode === 'login'
                  ? 'bg-sky-800/80 text-white border border-sky-500/40 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 text-sky-300" />
              <span>Sudah Punya Akun</span>
            </button>
          </div>

          {/* Error Banner */}
          {displayedError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs">
              <p className="font-bold">Perhatian:</p>
              <p className="text-[11px] mt-0.5 leading-relaxed">{displayedError}</p>
            </div>
          )}

          {/* Registration / Email Login Form */}
          <form onSubmit={handleSubmitForm} className="space-y-3.5">
            {authMode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                    <User className="w-3 h-3 text-sky-400" />
                    <span>Nama Lengkap {activeTabRole === 'siswa' ? 'Siswa' : 'Guru'}</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={activeTabRole === 'siswa' ? 'cth: Ahmad Fauzi' : 'cth: Diko Saputra, M.Pd.'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                    <School className="w-3 h-3 text-amber-400" />
                    <span>Asal Madrasah (Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="cth: MAN 1 Model"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/30"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                <Mail className="w-3 h-3 text-sky-400" />
                <span>Alamat Email</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={activeTabRole === 'siswa' ? 'siswa@madrasah.sch.id' : 'guru@madrasah.sch.id'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/30"
              />
            </div>

            <div className={authMode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-sky-400" />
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
                    className="w-full pl-3.5 pr-9 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {authMode === 'register' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-sky-200 flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-amber-400" />
                    <span>Ulangi Kata Sandi</span>
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang kata sandi"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700/80 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400/30"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className={`w-full py-3.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-lg ${
                activeTabRole === 'guru'
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/20'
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
                  <span>Buat Akun {activeTabRole === 'siswa' ? 'Siswa' : 'Guru'} Baru</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Masuk sebagai {activeTabRole === 'siswa' ? 'Siswa' : 'Guru'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Atau dengan Akun Google
            </span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          {/* Google Sign-in Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isBusy}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-3 bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 shadow-md hover:shadow-xl transition-all cursor-pointer disabled:opacity-50 active:scale-[0.99]"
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
              Masuk / Daftar dengan Google ({activeTabRole === 'siswa' ? 'Siswa' : 'Guru'})
            </span>
          </button>

          {/* Privacy & Firestore Note */}
          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            <span>Data tersimpan per-user di Firebase Firestore aman &amp; privat</span>
          </div>
        </div>

        {/* Kurikulum 4 Maharah الحج والعمرة Overview Cards */}
        <div className="mt-12 w-full max-w-5xl">
          <div className="flex items-center justify-between mb-4 px-1">
            <h3 className="text-xs font-bold uppercase tracking-widest text-amber-400/90 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>Cakupan 4 Maharah Buku Ajar الحَجُّ وَالْعُمْرَةُ</span>
            </h3>
            <span className="text-[11px] text-sky-300/80">Madrasah Aliyah Semester Gasal</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                bab: "Maharah 1 · Istima'",
                arab: 'مَهَارَةُ الْاِسْتِمَاعِ',
                tema: 'Menyimak Mufrodat & Kisah Umrah',
                tarkib: 'يَعْتَمِرُ، يَطُوْفُ حَوْلَ الْكَعْبَةِ، أَشْوَاطٌ',
              },
              {
                bab: 'Maharah 2 · Kalam',
                arab: 'مَهَارَةُ الْكَلَامِ',
                tema: 'Hiwar Salim-Jamil & Deskripsi Gambar',
                tarkib: 'أَقْضِي الْعُطْلَةَ فِي مَكَّةَ، مَسْجِدٌ نَبَوِيٌّ',
              },
              {
                bab: "Maharah 3 · Qira'ah",
                arab: 'مَهَارَةُ الْقِرَاءَةِ',
                tema: "Bacaan Umrah, Sa'id & Haji Zahrah",
                tarkib: 'صَحِيْحٌ / خَطَأٌ & Peta Manasik Interaktif',
              },
              {
                bab: 'Maharah 4 · Kitabah',
                arab: 'الْكِتَابَةُ وَأَنْوَاعُ الْخَبَرِ',
                tema: 'Susun Paragraf & Jenis Khabar',
                tarkib: 'مُفْرَدٌ، جُمْلَةٌ + ضَمِيْرٌ رَابِطٌ، شِبْهُ جُمْلَةٍ',
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-slate-900/60 border border-sky-900/40 backdrop-blur-xs flex flex-col justify-between hover:border-amber-500/30 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-amber-400 text-[11px]">{item.bab}</span>
                    <span className="font-arabic text-sky-200 text-sm font-bold">{item.arab}</span>
                  </div>
                  <h4 className="font-bold text-sm text-white mt-1">{item.tema}</h4>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                  <span className="text-sky-400 font-semibold">Fokus: </span>
                  <span className="font-arabic text-slate-200">{item.tarkib}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Footer with Copyright DikoSaputra */}
      <footer className="relative z-10 border-t border-amber-500/20 bg-[#04101d]/80 backdrop-blur-md py-6 px-4 text-center text-xs text-slate-400">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-medium text-slate-300">
            Al-Bayan (الْبَيَان) — Buku Ajar الحَجُّ وَالْعُمْرَةُ Bahasa Arab Madrasah Aliyah Semester Gasal
          </p>
          <div className="flex items-center gap-2 text-amber-300 font-bold bg-amber-500/10 border border-amber-400/30 px-3 py-1 rounded-full text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Hak Cipta © 2026 DikoSaputra</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
