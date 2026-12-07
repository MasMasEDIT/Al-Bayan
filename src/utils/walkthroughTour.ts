import introJs from 'intro.js';
import 'intro.js/introjs.css';
import type { Tour } from 'intro.js/src/packages/tour/tour';
import type { TourStep } from 'intro.js/src/packages/tour/steps';
import { UserRole } from '../types';

const TOUR_STORAGE_PREFIX = 'albayan_walkthrough_v1';

export function getWalkthroughStorageKey(uid: string, role: UserRole): string {
  return `${TOUR_STORAGE_PREFIX}_${uid}_${role}`;
}

export function hasSeenWalkthrough(uid: string, role: UserRole): boolean {
  try {
    return localStorage.getItem(getWalkthroughStorageKey(uid, role)) === 'done';
  } catch {
    return false;
  }
}

export function markWalkthroughSeen(uid: string, role: UserRole): void {
  try {
    localStorage.setItem(getWalkthroughStorageKey(uid, role), 'done');
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function isElementVisible(selector: string): boolean {
  const el = document.querySelector(selector);
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function filterVisibleSteps(candidates: Partial<TourStep>[]): Partial<TourStep>[] {
  return candidates.filter((step) => {
    if (!step.element) return true;
    if (typeof step.element === 'string') {
      return isElementVisible(step.element);
    }
    return true;
  });
}

function buildStudentSteps(displayName?: string): Partial<TourStep>[] {
  const greetingName = displayName ? `, ${displayName}` : '';
  return [
    {
      title: `Ahlan wa Sahlan${greetingName}!`,
      intro:
        'Selamat datang di Al-Bayan Bahasa Arab MA Kelas XII (الحَجُّ وَالْعُمْرَةُ). Mari ikuti tur singkat ini untuk mengenal fungsi setiap menu agar belajar lebih terarah.',
    },
    {
      element: '[data-tour="navbar-links"]',
      title: 'Menu Navigasi Utama',
      intro:
        'Gunakan bilah ini untuk berpindah cepat antar fitur: Beranda (ringkasan & semua modul), 4 Pertemuan (alur belajar terstruktur), Ustadz AI, Kuis evaluasi, dan Kamus pribadi.',
      position: 'bottom',
    },
    {
      element: '[data-tour="navbar-student-stats"]',
      title: 'Catatan Streak & Poin XP',
      intro:
        'Pantau konsistensi belajar harian dan poin XP Anda di sini. XP bertambah otomatis saat Anda mempelajari materi, bermain game, dan menyelesaikan evaluasi.',
      position: 'bottom',
    },
    {
      element: '[data-tour="student-join-class"]',
      title: 'Gabung Kelas dengan Kode Guru',
      intro:
        'Masukkan Kode Kelas yang dibagikan guru Anda (contoh: HAJ401) agar kehadiran, progres langkah, dan nilai evaluasi Pertemuan 1–4 otomatis masuk ke rekap kelas.',
      position: 'bottom',
    },
    {
      element: '[data-tour="student-learning-journey"]',
      title: 'Learning Journey & Lencana Pencapaian',
      intro:
        'Lihat persentase progres belajar dari 4 pertemuan di sini. Setiap pertemuan yang tuntas dengan nilai di atas 80 otomatis membuka Lencana Pencapaian digital!',
      position: 'top',
    },
    {
      element: '[data-tour="student-4-meetings"]',
      title: 'Jalur Pembelajaran 4 Pertemuan',
      intro:
        'Keempat pertemuan (Istima’, Kalam, Qira’ah, dan Kitabah) terbuka untuk dipelajari. Kehadiran dan langkah belajar Anda tercatat otomatis saat materi dibuka.',
      position: 'top',
    },
    {
      element: '[data-tour="student-menu-hub"]',
      title: 'Direktori Semua Menu Belajar',
      intro:
        'Akses langsung modul Mufrodat, Hiwar, Qira’ah, Qawa’id, Game Seru (XP), Video Animasi, Ustadz AI, dan Bedah I’rab. Gunakan tab filter untuk menyaring kategori.',
      position: 'top',
    },
    {
      element: '[data-tour="navbar-tour-btn"]',
      title: 'Putar Ulang Tur Panduan',
      intro:
        'Kapan saja Anda membutuhkan penjelasan ulang tentang navigasi atau fitur, tekan tombol Panduan ini.',
      position: 'bottom',
    },
  ];
}

function buildTeacherSteps(displayName?: string): Partial<TourStep>[] {
  const greetingName = displayName ? `, ${displayName}` : '';
  return [
    {
      title: `Selamat Datang di Portal Pendidik${greetingName}!`,
      intro:
        'Ini adalah ruang kendali khusus Guru Bahasa Arab MA Kelas XII (الحَجُّ وَالْعُمْرَةُ). Mari kenali menu dan alat ajar utama yang tersedia untuk Anda.',
    },
    {
      element: '[data-tour="navbar-links"]',
      title: 'Navigasi Utama Guru',
      intro:
        'Beralih cepat antara Dashboard Guru (manajemen kelas & nilai), Ruang Mengajar (4 pertemuan), Materi & Media (alat peraga & game kelas), Ustadz AI, serta Bedah I’rab.',
      position: 'bottom',
    },
    {
      element: '[data-tour="teacher-classroom-manager"]',
      title: 'Kelola Kelas & Kode Gabung Murid',
      intro:
        'Buat kelas baru untuk memperoleh Kode Kelas unik dan salin pesan undangan. Murid yang bergabung dengan kode ini progres dan nilainya langsung masuk ke rekap Anda.',
      position: 'bottom',
    },
    {
      element: '[data-tour="teacher-projector-guide"]',
      title: 'Panduan Mengajar 4 Pertemuan & Proyektor',
      intro:
        'Pilih Pertemuan 1–4 untuk melihat skenario mengajar 4 langkah dan jalankan Mode Presentasi Proyektor layar penuh saat mengajar di depan kelas.',
      position: 'top',
    },
    {
      element: '[data-tour="teacher-student-recap"]',
      title: 'Rekap Nilai, Grafik & Ekspor PDF',
      intro:
        'Pantau kehadiran & nilai siswa tiap pertemuan, bandingkan rata-rata kelas melalui grafik batang, lalu unduh rekap pertemuan dalam format PDF atau CSV.',
      position: 'top',
    },
    {
      element: '[data-tour="teacher-preview-student"]',
      title: 'Pratinjau Mode Siswa',
      intro:
        'Ingin melihat tampilan belajar seperti yang dilihat siswa? Klik tombol ini untuk pratinjau sementara tanpa mengubah status akun guru Anda.',
      position: 'left',
    },
    {
      element: '[data-tour="navbar-tour-btn"]',
      title: 'Putar Ulang Tur Panduan',
      intro:
        'Tekan tombol Panduan ini kapan saja apabila Anda ingin meninjau ulang penjelasan menu dan navigasi.',
      position: 'bottom',
    },
  ];
}

function buildObserverSteps(displayName?: string): Partial<TourStep>[] {
  const greetingName = displayName ? `, ${displayName}` : '';
  return [
    {
      title: `Selamat Datang di Portal Observer${greetingName}!`,
      intro:
        'Ini adalah ruang pengamatan khusus Dosen Pengampu Mata Kuliah Pembelajaran Bahasa Arab Berbasis Online. Anda dapat memantau kelas, progres siswa, laporan PDF, serta memberi catatan pengamatan.',
    },
    {
      element: '[data-tour="navbar-links"]',
      title: 'Navigasi Pengamat',
      intro:
        'Beralih cepat antara Portal Observer (rekap kelas & catatan pengamatan), Ruang Mengajar (alur 4 pertemuan), Materi & Media, serta Kotak Saran Web siswa.',
      position: 'bottom',
    },
    {
      element: '[data-tour="navbar-tour-btn"]',
      title: 'Putar Ulang Panduan',
      intro:
        'Klik tombol Panduan ini kapan saja untuk melihat kembali penjelasan navigasi aplikasi.',
      position: 'bottom',
    },
  ];
}

export function launchWalkthroughTour(options: {
  role: UserRole;
  displayName?: string;
  onFinished?: () => void;
}): Tour {
  const { role, displayName, onFinished } = options;
  const rawSteps =
    role === 'guru'
      ? buildTeacherSteps(displayName)
      : role === 'observer'
        ? buildObserverSteps(displayName)
        : buildStudentSteps(displayName);
  const steps = filterVisibleSteps(rawSteps);

  const tour = introJs.tour();
  let finalized = false;

  const finishOnce = () => {
    if (finalized) return;
    finalized = true;
    onFinished?.();
  };

  tour.setOptions({
    steps,
    nextLabel: 'Lanjut →',
    prevLabel: '← Kembali',
    skipLabel: 'Lewati',
    doneLabel: 'Selesai',
    hidePrev: false,
    showProgress: true,
    showBullets: true,
    showStepNumbers: true,
    stepNumbersOfLabel: 'dari',
    exitOnEsc: true,
    exitOnOverlayClick: false,
    keyboardNavigation: true,
    scrollToElement: true,
    scrollTo: 'element',
    scrollPadding: 90,
    overlayOpacity: 0.65,
    tooltipRenderAsHtml: false,
    tooltipClass: 'albayan-tour-tooltip',
    highlightClass: 'albayan-tour-highlight',
  });

  tour.onComplete(() => {
    finishOnce();
  });

  tour.onSkip(() => {
    finishOnce();
  });

  tour.onExit(() => {
    finishOnce();
  });

  void tour.start();
  return tour;
}
