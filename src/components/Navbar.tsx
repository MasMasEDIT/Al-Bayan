import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  LogOut,
  Flame,
  GraduationCap,
  BookOpenCheck,
  RotateCw,
  LayoutGrid,
  BotMessageSquare,
  Award,
  Bookmark,
  Calendar,
  KeyRound,
  BookOpen,
  Compass,
  Pencil,
  MessageSquarePlus,
  Eye,
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onStartTour: () => void;
  onOpenProfile: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onStartTour,
  onOpenProfile,
}) => {
  const {
    currentUser,
    userProfile,
    activeClassCode,
    activeObservedClassCode,
    feedbackList,
    logout,
    isStudentPreview,
    setStudentPreview,
  } = useAuth();
  const isActualGuru = userProfile?.role === 'guru';
  const isActualObserver = userProfile?.role === 'observer';
  const isGuru = isActualGuru && !isStudentPreview;
  const isObserver = isActualObserver && !isStudentPreview;
  const homeTab = isGuru ? 'teacher' : isObserver ? 'observer' : 'dashboard';
  const unreadTeacherNotes =
    !isGuru && !isObserver
      ? feedbackList.filter((f) => f.direction === 'teacher_to_student' && f.status !== 'selesai')
          .length
      : 0;

  const topLinks = isGuru
    ? [
        { id: 'teacher', label: 'Dashboard Guru', icon: BookOpenCheck },
        { id: 'meetings', label: 'Ruang Mengajar', icon: Calendar },
        { id: 'dashboard', label: 'Materi & Media', icon: BookOpen },
        { id: 'tutor', label: 'Ustadz AI', icon: BotMessageSquare },
        { id: 'irab', label: "Bedah I'rab", icon: Sparkles },
      ]
    : isObserver
      ? [
          { id: 'observer', label: 'Portal Observer', icon: Eye },
          { id: 'meetings', label: 'Ruang Mengajar', icon: Calendar },
          { id: 'dashboard', label: 'Materi & Media', icon: BookOpen },
          { id: 'feedback', label: 'Saran Web', icon: MessageSquarePlus },
          { id: 'tutor', label: 'Ustadz AI', icon: BotMessageSquare },
        ]
      : [
          { id: 'dashboard', label: 'Beranda', icon: LayoutGrid },
          { id: 'meetings', label: '4 Pertemuan', icon: Calendar },
          { id: 'tutor', label: 'Ustadz AI', icon: BotMessageSquare },
          { id: 'quiz', label: 'Kuis', icon: Award },
          { id: 'saved', label: 'Kamus', icon: Bookmark },
          { id: 'feedback', label: 'Saran Web', icon: MessageSquarePlus, badge: unreadTeacherNotes },
        ];

  const handleExitStudentPreview = () => {
    if (isActualGuru) {
      setStudentPreview(false);
      setActiveTab('teacher');
    } else if (isActualObserver) {
      setStudentPreview(false);
      setActiveTab('observer');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#071a2e]/95 backdrop-blur-md border-b border-amber-500/20 shadow-md shadow-black/20 text-white print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Zone 1: Clean Single-Line Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab(homeTab)}
            className="flex items-center gap-2.5 cursor-pointer group whitespace-nowrap shrink-0 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <span className="font-arabic text-xl leading-none font-bold">ب</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-base sm:text-lg text-white tracking-tight">
                Al-Bayan
              </span>
              <span className="font-arabic text-amber-300 text-lg font-bold hidden sm:inline">
                الْبَيَان
              </span>
            </div>
          </button>

          {/* Zone 2: Role-Specific Primary Navigation */}
          <nav
            data-tour="navbar-links"
            className="hidden md:flex items-center gap-1.5"
            aria-label="Navigasi utama"
          >
            {topLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setActiveTab(link.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? link.id === 'teacher' || isGuru
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : link.id === 'observer' || isObserver
                          ? 'bg-emerald-400 text-slate-950 font-bold'
                          : 'bg-sky-600 text-white font-bold'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                  {'badge' in link && typeof link.badge === 'number' && link.badge > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
                      {link.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Role-Specific User Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {activeTab !== homeTab && (
              <button
                type="button"
                onClick={() => setActiveTab(homeTab)}
                className={`md:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                  isGuru
                    ? 'bg-amber-400 text-slate-950'
                    : isObserver
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-sky-600 text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isGuru ? 'Dashboard' : isObserver ? 'Portal' : 'Beranda'}</span>
              </button>
            )}

            {/* Role Badge: Mode Guru / Mode Observer / Mode Siswa */}
            {isActualGuru ? (
              isStudentPreview ? (
                <button
                  type="button"
                  onClick={handleExitStudentPreview}
                  title="Kembali ke tampilan Dashboard Guru"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 bg-amber-500/20 border-amber-400/40 text-amber-300 hover:bg-amber-500/30"
                >
                  <BookOpenCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Kembali ke Mode Guru</span>
                  <RotateCw className="w-3 h-3 opacity-80" />
                </button>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 bg-amber-500/20 border-amber-400/40 text-amber-300">
                  <BookOpenCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Mode Guru</span>
                </div>
              )
            ) : isActualObserver ? (
              isStudentPreview ? (
                <button
                  type="button"
                  onClick={handleExitStudentPreview}
                  title="Kembali ke Portal Observer Dosen Pengampu"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 bg-emerald-500/20 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/30"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Kembali ke Mode Observer</span>
                  <RotateCw className="w-3 h-3 opacity-80" />
                </button>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 bg-emerald-500/20 border-emerald-400/40 text-emerald-300">
                  <Eye className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Mode Observer</span>
                </div>
              )
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 bg-sky-900/50 border-sky-400/30 text-sky-200">
                <GraduationCap className="w-3.5 h-3.5 text-sky-300" />
                <span>Mode Siswa</span>
              </div>
            )}

            {/* Right Status Pill: Classroom Code for Guru/Observer, Streak & XP for Siswa */}
            {userProfile && (
              isGuru ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('teacher')}
                  title="Kelola kelas di Dashboard Guru"
                  className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/70 border border-amber-400/30 text-xs whitespace-nowrap cursor-pointer hover:border-amber-400/60"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-slate-300 font-medium">
                    {activeClassCode ? 'Kelas:' : 'Pendidik'}
                  </span>
                  {activeClassCode && (
                    <span className="font-mono font-bold text-amber-300">{activeClassCode}</span>
                  )}
                </button>
              ) : isObserver ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('observer')}
                  title="Lihat kelas yang sedang diamati"
                  className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/70 border border-emerald-400/35 text-xs whitespace-nowrap cursor-pointer hover:border-emerald-400/70"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-slate-300 font-medium">
                    {activeObservedClassCode ? 'Observer:' : 'Pengamat'}
                  </span>
                  {activeObservedClassCode && (
                    <span className="font-mono font-bold text-emerald-300">
                      {activeObservedClassCode}
                    </span>
                  )}
                </button>
              ) : (
                <div
                  data-tour="navbar-student-stats"
                  className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-900/60 border border-sky-800/50 text-xs tabular-nums whitespace-nowrap"
                >
                  <span className="flex items-center gap-1 text-amber-300 font-semibold" title="Hari beruntun belajar">
                    <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{userProfile.streak || 1} Hari</span>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">|</span>
                  <span className="flex items-center gap-1 text-sky-300 font-semibold" title="Total XP">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>{userProfile.xp || 0} XP</span>
                  </span>
                </div>
              )
            )}

            {/* Replayable Guided Tour Button */}
            <button
              type="button"
              data-tour="navbar-tour-btn"
              onClick={onStartTour}
              title="Mulai tur panduan penggunaan aplikasi"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-sky-400/30 bg-white/5 hover:bg-white/15 text-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Panduan</span>
            </button>

            {/* Clickable User Avatar & Name -> Open Profile Edit Modal */}
            <button
              type="button"
              onClick={onOpenProfile}
              title="Ubah nama & profil akun"
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-white/5 hover:bg-white/15 border border-amber-400/25 transition-colors cursor-pointer shrink-0"
            >
              {currentUser?.photoURL ? (
                <img
                  src={currentUser.photoURL}
                  alt={userProfile?.displayName || currentUser.displayName || 'Pengguna'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full ring-1 ring-amber-400/40 object-cover shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-sky-900 text-sky-100 flex items-center justify-center font-bold text-xs ring-1 ring-sky-400/30 shrink-0">
                  {(userProfile?.displayName || currentUser?.displayName || 'U')[0]}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-white max-w-[120px] truncate">
                {userProfile?.displayName || currentUser?.displayName || 'Ubah Profil'}
              </span>
              <Pencil className="w-3 h-3 text-amber-300 shrink-0" />
            </button>

            {/* Logout Button */}
            <button
              type="button"
              onClick={logout}
              title="Keluar dari akun"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-200 bg-rose-950/70 hover:bg-rose-900 border border-rose-500/30 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

