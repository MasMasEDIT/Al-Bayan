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
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { currentUser, userProfile, logout, updateUserRole } = useAuth();
  const isGuru = userProfile?.role === 'guru';

  const topLinks = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutGrid },
    { id: 'meetings', label: '4 Pertemuan', icon: Calendar },
    { id: 'tutor', label: 'Ustadz AI', icon: BotMessageSquare },
    { id: 'quiz', label: 'Kuis', icon: Award },
    { id: 'saved', label: 'Kamus', icon: Bookmark },
    ...(isGuru ? [{ id: 'teacher', label: 'Portal Guru', icon: BookOpenCheck }] : []),
  ];

  const handleToggleRole = async () => {
    const nextRole = isGuru ? 'siswa' : 'guru';
    await updateUserRole(nextRole);
    if (nextRole === 'guru') {
      setActiveTab('teacher');
    } else if (activeTab === 'teacher') {
      setActiveTab('dashboard');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#071a2e]/95 backdrop-blur-md border-b border-amber-500/20 shadow-md shadow-black/20 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Zone 1: Clean Single-Line Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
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

          {/* Zone 2: Concise Primary Navigation (4–5 single-line items, never overflows) */}
          <nav className="hidden md:flex items-center gap-1.5" aria-label="Navigasi utama">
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
                      ? link.id === 'teacher'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-sky-600 text-white font-bold'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact User Controls & Beranda Shortcut on Mobile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {activeTab !== 'dashboard' && (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="md:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
            )}

            {/* Quick Role Toggle (Siswa <-> Guru) */}
            <button
              type="button"
              onClick={handleToggleRole}
              title={`Klik untuk beralih ke mode ${isGuru ? 'Siswa' : 'Guru'}`}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isGuru
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-sky-900/50 border-sky-400/30 text-sky-200 hover:bg-sky-900/80'
              }`}
            >
              {isGuru ? (
                <>
                  <BookOpenCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Guru</span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-3.5 h-3.5 text-sky-300" />
                  <span>Siswa</span>
                </>
              )}
              <RotateCw className="w-3 h-3 opacity-70" />
            </button>

            {/* User Stats (Streak & XP) */}
            {userProfile && (
              <div className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-900/60 border border-sky-800/50 text-xs tabular-nums whitespace-nowrap">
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
            )}

            {/* User Avatar */}
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'Pengguna'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full ring-2 ring-amber-400/30 object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-sky-900 text-sky-100 flex items-center justify-center font-bold text-xs ring-1 ring-sky-400/30 shrink-0">
                {currentUser?.displayName?.[0] || 'U'}
              </div>
            )}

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

