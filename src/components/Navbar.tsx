import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  Compass,
  MessageSquare,
  Sparkles,
  Award,
  Bookmark,
  LogOut,
  Flame,
  BotMessageSquare,
  LayoutDashboard,
  GraduationCap,
  BookOpenCheck,
  RotateCw,
  Gamepad2,
  Film,
  BookOpenText,
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { currentUser, userProfile, logout, updateUserRole } = useAuth();
  const isGuru = userProfile?.role === 'guru';

  const navItems = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'games', label: 'Game Seru (XP)', icon: Gamepad2 },
    { id: 'videos', label: 'Video Animasi', icon: Film },
    { id: 'mufrodat', label: 'Mufrodat Haji', icon: BookOpen },
    { id: 'hiwar', label: 'Hiwar & Gambar', icon: MessageSquare },
    { id: 'qiraah', label: "Qira'ah & Manasik", icon: BookOpenText },
    { id: 'qawaid', label: "Qawa'id Khabar", icon: Compass },
    { id: 'irab', label: "Bedah I'rab AI", icon: Sparkles },
    { id: 'quiz', label: 'Ujian & Kuis', icon: Award },
    { id: 'tutor', label: 'Tutor Ustadz AI', icon: BotMessageSquare },
    { id: 'saved', label: 'Kamus Saya', icon: Bookmark },
    // If teacher, show Portal Guru
    ...(isGuru
      ? [{ id: 'teacher', label: 'Portal Guru (Silabus)', icon: BookOpenCheck }]
      : []),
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
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Logo & Class 10 Aliyah Title */}
          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <span className="font-arabic text-2xl leading-none font-bold">ب</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-base sm:text-lg text-white tracking-tight whitespace-nowrap">
                  Al-Bayan
                </span>
                <span className="font-arabic text-amber-300 text-lg font-bold">
                  الْبَيَان
                </span>
                <span className="hidden sm:inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-950/90 text-sky-200 border border-sky-400/30 whitespace-nowrap">
                  MA XII · الحج والعمرة
                </span>
              </div>
              <p className="text-xs text-sky-200/85 font-medium">
                Buku Ajar Bahasa Arab Madrasah Aliyah Semester Gasal
              </p>
            </div>
          </div>

          {/* Right Header Controls (Role switch, Streak, XP, Avatar, Logout) */}
          <div className="flex items-center gap-2.5">
            
            {/* Quick Role Toggle (Siswa <-> Guru) */}
            <button
              onClick={handleToggleRole}
              title={`Klik untuk berganti ke mode ${isGuru ? 'Siswa' : 'Guru'}`}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                isGuru
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-sky-900/40 border-sky-400/30 text-sky-200 hover:bg-sky-900/60'
              }`}
            >
              {isGuru ? (
                <>
                  <BookOpenCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-xs">Guru MA</span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-3.5 h-3.5 text-sky-300" />
                  <span className="text-xs">Siswa MA</span>
                </>
              )}
              <RotateCw className="w-3 h-3 text-slate-400 opacity-70" />
            </button>

            {/* Copyright DikoSaputra Badge */}
            <div className="hidden lg:flex items-center text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 px-2.5 py-1 rounded-full shadow-xs whitespace-nowrap">
              <span>© DikoSaputra</span>
            </div>

            {/* User Stats Badges (Streak & XP) */}
            {userProfile && (
              <div className="hidden md:flex items-center gap-2 bg-slate-900/60 px-3 py-1 rounded-full border border-sky-800/50 text-xs tabular-nums">
                {/* Streak */}
                <div className="flex items-center gap-1 text-amber-300 font-semibold" title="Hari beruntun belajar">
                  <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{userProfile.streak || 1} Hari</span>
                </div>
                <div className="w-px h-3 bg-slate-700" />
                {/* XP */}
                <div className="flex items-center gap-1 text-sky-300 font-semibold" title="Total XP">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{userProfile.xp || 0} XP</span>
                </div>
              </div>
            )}

            {/* User Avatar */}
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'Pengguna'}
                className="w-8 h-8 rounded-full ring-2 ring-amber-400/30 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-sky-900 text-sky-100 flex items-center justify-center font-bold text-xs ring-1 ring-sky-400/30">
                {currentUser?.displayName?.[0] || 'U'}
              </div>
            )}

            {/* Logout Button */}
            <button
              onClick={logout}
              title="Keluar dari akun (Logout)"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-300 bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/30 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Elegant Navigation Bar */}
        <div className="flex overflow-x-auto no-scrollbar border-t border-sky-900/50 py-1.5 gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isSpecialGuru = item.id === 'teacher';

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer font-medium ${
                  isActive
                    ? isSpecialGuru
                      ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-slate-950 font-bold shadow-md shadow-amber-900/40'
                      : 'bg-sky-600 text-white font-bold shadow-sm shadow-sky-950/40 border border-sky-400/40'
                    : isSpecialGuru
                    ? 'text-amber-300 hover:bg-amber-950/40 border border-amber-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? (isSpecialGuru ? 'text-slate-950' : 'text-amber-300') : 'text-sky-400/80'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
