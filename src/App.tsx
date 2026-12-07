/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { MufrodatView } from './components/MufrodatView';
import { QawaidView } from './components/QawaidView';
import { HiwarView } from './components/HiwarView';
import { IrabAnalyzerView } from './components/IrabAnalyzerView';
import { QuizView } from './components/QuizView';
import { TutorChatView } from './components/TutorChatView';
import { SavedWordsView } from './components/SavedWordsView';
import { TeacherPortalView } from './components/TeacherPortalView';
import { GamesView } from './components/GamesView';
import { VideoLearningView } from './components/VideoLearningView';
import { QiraahView } from './components/QiraahView';
import { MeetingsView } from './components/MeetingsView';
import { PresentationModal } from './components/PresentationModal';
import { ProfileModal } from './components/ProfileModal';
import { StudentFeedbackView } from './components/StudentFeedbackView';
import { ObserverPortalView } from './components/ObserverPortalView';
import { MEETINGS_CURRICULUM } from './data/meetingsData';
import { PertemuanId } from './types';
import {
  hasSeenWalkthrough,
  launchWalkthroughTour,
  markWalkthroughSeen,
} from './utils/walkthroughTour';
import type { Tour } from 'intro.js/src/packages/tour/tour';
import { Loader2, Sparkles, ShieldCheck, ArrowLeft, Calendar } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Terjadi gangguan pada aplikasi.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Al-Bayan ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07172b] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-amber-400/30 rounded-3xl p-6 space-y-4 text-center">
            <h1 className="font-display text-xl font-extrabold text-amber-300">
              Terjadi Gangguan Koneksi atau Akses
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const getModuleLabel = (tab: string, roleMode: 'guru' | 'observer' | 'siswa'): string => {
  const isTeachingView = roleMode === 'guru' || roleMode === 'observer';
  if (tab === 'dashboard') return isTeachingView ? 'Materi & Media Mengajar' : 'Beranda Belajar';
  if (tab === 'meetings')
    return isTeachingView ? 'Ruang Mengajar 4 Pertemuan' : 'Ruang Belajar 4 Pertemuan';
  const labels: Record<string, string> = {
    games: 'Game Seru (XP)',
    videos: 'Video Animasi Cerita',
    mufrodat: "Maharah Istima' & Mufrodat Haji",
    hiwar: 'Maharah Kalam: Hiwar & Kartu Gambar',
    qiraah: "Maharah Qira'ah & Peta Manasik",
    qawaid: "Maharah Kitabah & Anwa'ul Khabar",
    irab: "Bedah Kalimat & I'rab AI",
    quiz: isTeachingView ? 'Bank Soal & Simulasi Kuis' : 'Ujian & Kuis Evaluasi',
    tutor: 'Tutor Ustadz Al-Bayan AI',
    saved: 'Kamus Pribadi Saya',
    feedback: 'Saran & Kritik Web',
    teacher: 'Dashboard Guru & Rekap Kelas',
    observer: 'Portal Observer Dosen Pengampu',
  };
  return labels[tab] || 'Modul Belajar';
};

const MainAppContent: React.FC = () => {
  const { currentUser, userProfile, loading, isStudentPreview } = useAuth();
  const isGuru = userProfile?.role === 'guru' && !isStudentPreview;
  const isObserver = userProfile?.role === 'observer' && !isStudentPreview;
  const effectiveRoleMode: 'guru' | 'observer' | 'siswa' = isGuru
    ? 'guru'
    : isObserver
      ? 'observer'
      : 'siswa';

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [activeMeetingId, setActiveMeetingId] = useState<PertemuanId>('p1');
  const [presentationState, setPresentationState] = useState<{
    meetingId: PertemuanId;
    slideIndex: number;
  } | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [manualTourRequested, setManualTourRequested] = useState<boolean>(false);
  const lastEffectiveRoleRef = useRef<'guru' | 'observer' | 'siswa' | undefined>(undefined);
  const activeTourRef = useRef<Tour | null>(null);

  // Sync default landing workspace whenever user logs in or toggles Student Preview
  useEffect(() => {
    if (!currentUser || !userProfile?.role) {
      lastEffectiveRoleRef.current = undefined;
      setActiveTab('dashboard');
      return;
    }

    if (lastEffectiveRoleRef.current !== effectiveRoleMode) {
      lastEffectiveRoleRef.current = effectiveRoleMode;
      setActiveTab(
        effectiveRoleMode === 'guru'
          ? 'teacher'
          : effectiveRoleMode === 'observer'
            ? 'observer'
            : 'dashboard'
      );
    }
  }, [currentUser, userProfile?.role, effectiveRoleMode]);

  const homeTab = isGuru ? 'teacher' : isObserver ? 'observer' : 'dashboard';
  const effectiveTab =
    (!isGuru && activeTab === 'teacher') || (!isObserver && activeTab === 'observer')
      ? homeTab
      : activeTab;

  // Auto-launch intro.js walkthrough on first login for each user & role, or on manual replay
  useEffect(() => {
    if (loading || !currentUser || !userProfile?.role || presentationState) return;
    if (effectiveTab !== homeTab) return;

    const tourRole = effectiveRoleMode;
    const shouldAutoStart = !isStudentPreview && !hasSeenWalkthrough(currentUser.uid, tourRole);
    if (!shouldAutoStart && !manualTourRequested) return;

    const timer = window.setTimeout(() => {
      if (activeTourRef.current?.isActive()) {
        void activeTourRef.current.exit(true);
      }
      activeTourRef.current = launchWalkthroughTour({
        role: tourRole,
        displayName: userProfile.displayName,
        onFinished: () => {
          markWalkthroughSeen(currentUser.uid, tourRole);
          activeTourRef.current = null;
        },
      });
      if (manualTourRequested) {
        setManualTourRequested(false);
      }
    }, manualTourRequested ? 180 : 650);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    loading,
    currentUser,
    userProfile?.role,
    userProfile?.displayName,
    effectiveRoleMode,
    isStudentPreview,
    effectiveTab,
    homeTab,
    presentationState,
    manualTourRequested,
  ]);

  // Clean up any open tour when user logs out
  useEffect(() => {
    if (!currentUser && activeTourRef.current?.isActive()) {
      void activeTourRef.current.exit(true);
      activeTourRef.current = null;
    }
  }, [currentUser]);

  const handleStartTour = () => {
    setPresentationState(null);
    setActiveTab(homeTab);
    setManualTourRequested(true);
  };

  const handleOpenMeeting = (meetingId: PertemuanId) => {
    setActiveMeetingId(meetingId);
    setActiveTab('meetings');
  };

  const handleOpenPresentation = (meetingId: PertemuanId, startSlide = 0) => {
    setPresentationState({ meetingId, slideIndex: startSlide });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07172b] flex flex-col items-center justify-center text-white space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 flex items-center justify-center text-3xl font-bold font-arabic text-slate-950 shadow-2xl shadow-amber-500/20">
          ب
        </div>
        <div className="flex items-center gap-2 text-sky-300 text-xs tracking-wide">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>Memuat Al-Bayan • الحَجُّ وَالْعُمْرَةُ Bahasa Arab MA XII...</span>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  const presentationMeeting = presentationState
    ? MEETINGS_CURRICULUM.find((m) => m.id === presentationState.meetingId) || MEETINGS_CURRICULUM[0]
    : null;

  return (
    <div className="min-h-screen bg-[#f8f7f2] flex flex-col selection:bg-amber-500 selection:text-slate-950">
      <Navbar
        activeTab={effectiveTab}
        setActiveTab={setActiveTab}
        onStartTour={handleStartTour}
        onOpenProfile={() => setProfileModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12">
        {effectiveTab !== homeTab && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab(homeTab)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-400 text-slate-800 hover:text-sky-900 text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-sky-700" />
                <span>
                  {isGuru
                    ? 'Kembali ke Dashboard Guru'
                    : isObserver
                      ? 'Kembali ke Portal Observer'
                      : 'Kembali ke Menu Beranda'}
                </span>
              </button>

              {effectiveTab !== 'meetings' &&
                effectiveTab !== 'teacher' &&
                effectiveTab !== 'observer' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('meetings')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-sky-700" />
                    <span>
                      {isGuru || isObserver
                        ? 'Kembali ke Ruang Mengajar'
                        : 'Kembali ke Ruang Pertemuan'}
                    </span>
                  </button>
                )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <span>
                {isGuru ? 'Dashboard Guru' : isObserver ? 'Portal Observer' : 'Beranda'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-slate-900">
                {getModuleLabel(effectiveTab, effectiveRoleMode)}
              </span>
            </div>
          </div>
        )}

        {effectiveTab === 'dashboard' && (
          <DashboardView
            onNavigate={setActiveTab}
            onOpenMeeting={handleOpenMeeting}
            onOpenPresentation={handleOpenPresentation}
            onOpenProfile={() => setProfileModalOpen(true)}
          />
        )}
        {effectiveTab === 'meetings' && (
          <MeetingsView
            initialMeetingId={activeMeetingId}
            onNavigate={setActiveTab}
            onOpenPresentation={handleOpenPresentation}
          />
        )}
        {effectiveTab === 'games' && <GamesView />}
        {effectiveTab === 'videos' && <VideoLearningView />}
        {effectiveTab === 'mufrodat' && <MufrodatView />}
        {effectiveTab === 'hiwar' && <HiwarView />}
        {effectiveTab === 'qiraah' && <QiraahView />}
        {effectiveTab === 'qawaid' && <QawaidView />}
        {effectiveTab === 'irab' && <IrabAnalyzerView />}
        {effectiveTab === 'quiz' && <QuizView />}
        {effectiveTab === 'tutor' && <TutorChatView />}
        {effectiveTab === 'saved' && <SavedWordsView />}
        {effectiveTab === 'feedback' && (
          <StudentFeedbackView onOpenMeeting={handleOpenMeeting} />
        )}
        {effectiveTab === 'teacher' && isGuru && (
          <TeacherPortalView
            onOpenMeeting={handleOpenMeeting}
            onOpenPresentation={handleOpenPresentation}
            onOpenProfile={() => setProfileModalOpen(true)}
          />
        )}
        {effectiveTab === 'observer' && isObserver && (
          <ObserverPortalView
            onOpenMeeting={handleOpenMeeting}
            onOpenPresentation={handleOpenPresentation}
            onOpenProfile={() => setProfileModalOpen(true)}
          />
        )}
      </main>

      {presentationMeeting && presentationState && (
        <PresentationModal
          meeting={presentationMeeting}
          allMeetings={MEETINGS_CURRICULUM}
          initialSlideIndex={presentationState.slideIndex}
          onSelectMeeting={(meetingId) => setPresentationState({ meetingId, slideIndex: 0 })}
          onClose={() => setPresentationState(null)}
        />
      )}

      {profileModalOpen && <ProfileModal onClose={() => setProfileModalOpen(false)} />}

      {/* Islamic Royal Footer with Copyright Tim Pengembang */}
      <footer className="border-t border-amber-500/20 bg-gradient-to-b from-[#071a2e] to-[#04101d] text-white py-8 px-4 sm:px-6 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-bold shadow-lg shadow-amber-500/20">
              <span className="font-arabic text-2xl font-bold">ب</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base text-white tracking-tight">AL-BAYAN</span>
                <span className="font-arabic text-amber-300 text-base font-bold">الْبَيَان</span>
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-sky-950/80 text-sky-200 border border-sky-400/30">
                  MA XII · الحج والعمرة
                </span>
              </div>
              <p className="text-xs text-sky-300/80 mt-0.5">
                Buku Ajar Bahasa Arab Madrasah Aliyah Semester Gasal • Disusun oleh Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil
              </p>
            </div>
          </div>

          <div className="text-center md:text-right space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Diciptakan dan Dikembangkan oleh <span className="font-bold text-amber-200">Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil</span> • Hak Cipta Dilindungi Undang-Undang
            </p>
            <div className="flex items-center justify-center md:justify-end gap-3 text-[10px] text-sky-300/80 pt-1">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-sky-400" />
                Firebase Auth &amp; Firestore Isolated
              </span>
              <span>•</span>
              <span>Express + Gemini AI Server-Side</span>
              <span>•</span>
              <span>Vercel Ready</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <MainAppContent />
      </AuthProvider>
    </AppErrorBoundary>
  );
}
