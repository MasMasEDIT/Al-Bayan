import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { MUFRODAT_DATA } from '../data/learningData';
import { speakArabic } from '../lib/audio';
import {
  Gamepad2,
  Trophy,
  Timer,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Flame,
  Award,
  Zap,
  Shuffle,
  Layers,
  Puzzle,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

// Sound generator using Web Audio API
const playTone = (type: 'correct' | 'wrong' | 'win' | 'click', soundEnabled: boolean) => {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'correct') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.2);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === 'wrong') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(164.81, now + 0.25);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'win') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.1);
      osc.frequency.setValueAtTime(659.25, now + 0.2);
      osc.frequency.setValueAtTime(880, now + 0.3);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  } catch {
    // Audio context may be restricted
  }
};

// Paragraf Acak Halaman 26 (Kisah Shalih) - Urutan asli: 3 -> 5 -> 2 -> 1 -> 4 -> 6
const SHALIH_PARAGRAPH_INITIAL = [
  { id: 1, arabic: 'وَيُصَلِّي الْمَغْرِبَ وَالْعِشَاءَ.', indo: 'dan melaksanakan shalat Maghrib dan Isya.' },
  { id: 2, arabic: 'يَذْهَبُ صَالِحٌ مَعَ أُسْرَتِهِ إِلَى الْمَسْجِدِ قَبْلَ صَلَاةِ الْعَصْرِ،', indo: 'Shalih pergi bersama keluarganya ke masjid sebelum shalat Ashar,' },
  { id: 3, arabic: 'صَالِحٌ يَقْضِيْ عُطْلَةَ رَمَضَانَ فِيْ مَكَّةَ وَالْمَدِيْنَةِ.', indo: 'Shalih mengisi liburan Ramadhan di Makkah dan Madinah.' },
  { id: 4, arabic: 'صَالِحٌ يَتَنَاوَلُ الْفُطُوْرَ فِي الْمَسْجِدِ،', indo: 'Shalih menyantap hidangan buka puasa di masjid,' },
  { id: 5, arabic: 'فِيْ مَكَّةَ يَسْكُنُ فِيْ فُنْدُقٍ قَرِيْبٍ مِنَ الْمَسْجِدِ الْحَرَامِ.', indo: 'Di Makkah ia menginap di hotel dekat Masjidil Haram.' },
  { id: 6, arabic: 'وَلَا يَأْكُلُ كَثِيْرًا؛ يَتَنَاوَلُ التَّمْرَ وَالْمَاءَ وَالْقَهْوَةَ.', indo: 'dan tidak makan berlebihan; ia menyantap kurma, air, dan kopi.' },
];
const SHALIH_CORRECT_ORDER = [3, 5, 2, 1, 4, 6];

// Susun Kata Kalimat Haji & Umrah
const SCRAMBLE_QUESTIONS = [
  {
    id: 'scramble-1',
    bab: 'Teks 1 (Halaman 15)',
    type: 'Urutan Manasik Thawaf',
    translation: 'Kami berthawaf mengelilingi Ka\'bah sebanyak tujuh putaran.',
    correctTokens: ['طُفْنَا', 'حَوْلَ', 'الْكَعْبَةِ', 'سَبْعَةَ', 'أَشْوَاطٍ'],
    scrambledTokens: ['سَبْعَةَ', 'حَوْلَ', 'طُفْنَا', 'أَشْوَاطٍ', 'الْكَعْبَةِ'],
    grammarNote: 'Fi\'il + Fa\'il (طُفْنَا) diikuti Dzaraf makan (حَوْلَ الْكَعْبَةِ) dan hitungan putaran (سَبْعَةَ أَشْوَاطٍ).',
  },
  {
    id: 'scramble-2',
    bab: 'Hiwar Jamil (Halaman 10)',
    type: 'Khabar Mufrad / Ibadah',
    translation: 'Saya shalat dua rakaat di belakang Maqam Ibrahim.',
    correctTokens: ['أُصَلِّيْ', 'رَكْعَتَيْنِ', 'خَلْفَ', 'مَقَامِ', 'إِبْرَاهِيْمَ'],
    scrambledTokens: ['مَقَامِ', 'أُصَلِّيْ', 'خَلْفَ', 'إِبْرَاهِيْمَ', 'رَكْعَتَيْنِ'],
    grammarNote: 'خَلْفَ adalah Dzaraf makan yang disandarkan kepada مَقَامِ إِبْرَاهِيْمَ.',
  },
  {
    id: 'scramble-3',
    bab: 'Teks Zahrah (Halaman 18)',
    type: 'Manasik Haji',
    translation: 'Zahrah kembali ke Mina untuk melempar jumrah.',
    correctTokens: ['عَادَتْ', 'زَهْرَةُ', 'إِلَى', 'مِنَى', 'لِرَمْيِ', 'الْجَمَرَاتِ'],
    scrambledTokens: ['لِرَمْيِ', 'مِنَى', 'عَادَتْ', 'الْجَمَرَاتِ', 'زَهْرَةُ', 'إِلَى'],
    grammarNote: 'Fi\'il Muannats (عَادَتْ) diikuti Fa\'il nama perempuan (زَهْرَةُ) dan keterangan tujuan.',
  },
  {
    id: 'scramble-4',
    bab: 'Qawaid (Halaman 23)',
    type: "Anwa'ul Khabar",
    translation: 'Orang-orang yang berpuasa berada di sekitar meja makan.',
    correctTokens: ['الصَّائِمُوْنَ', 'حَوْلَ', 'الْمَائِدَةِ'],
    scrambledTokens: ['حَوْلَ', 'الصَّائِمُوْنَ', 'الْمَائِدَةِ'],
    grammarNote: 'Jumlah Ismiyyah dengan Mubtada\' Jamak Mudzakkar Salim (الصَّائِمُوْنَ) + Khabar Syibhul Jumlah Dzaraf (حَوْلَ الْمَائِدَةِ).',
  },
];

// Game 3: Sortir Anwa'ul Khabar (PDF Halaman 23-24)
const KHABAR_SORT_ITEMS = [
  {
    sentence: 'الْأَطْفَالُ مَسْرُوْرُوْنَ فِي الْمَسْجِدِ الْحَرَامِ',
    highlight: 'مَسْرُوْرُوْنَ',
    meaning: 'Anak-anak itu gembira di Masjidil Haram',
    type: 'Khabar Mufrad' as const,
    hint: 'Halaman 23: مَسْرُوْرُوْنَ adalah satu kata tunggal (bukan kalimat & bukan jar majrur/dzaraf), jadi disebut Khabar Mufrad.',
  },
  {
    sentence: 'الْحَجُّ دُرُوْسُهُ كَثِيْرَةٌ',
    highlight: 'دُرُوْسُهُ كَثِيْرَةٌ',
    meaning: 'Ibadah haji itu pelajarannya banyak',
    type: 'Khabar Jumlah' as const,
    hint: 'Halaman 23: Tersusun dari Mubtada\' 2 + Khabar 2 dengan Dhamir Rabith (هُ), yaitu Khabar Jumlah Ismiyyah.',
  },
  {
    sentence: 'الصَّائِمُوْنَ حَوْلَ الْمَائِدَةِ',
    highlight: 'حَوْلَ الْمَائِدَةِ',
    meaning: 'Orang-orang berpuasa berada di sekitar hidangan',
    type: 'Syibhul Jumlah' as const,
    hint: 'Halaman 23: Diawali Dzaraf Makan (حَوْلَ = di sekitar), tergolong Khabar Syibhul Jumlah.',
  },
  {
    sentence: 'الْحُجَّاجُ يَبِيْتُ فِيْ مِنَى',
    highlight: 'يَبِيْتُ فِيْ مِنَى',
    meaning: 'Jamaah haji bermalam di Mina',
    type: 'Khabar Jumlah' as const,
    hint: 'Halaman 23: Diawali kata kerja Fi\'il Mudhari\' (يَبِيْتُ), sehingga menjadi Khabar Jumlah Fi\'liyyah.',
  },
  {
    sentence: 'الْحَاجُّ فِيْ مِنَى',
    highlight: 'فِيْ مِنَى',
    meaning: 'Jamaah haji berada di Mina',
    type: 'Syibhul Jumlah' as const,
    hint: 'Halaman 23: Tersusun dari Huruf Jar (فِيْ) + Isim Majrur (مِنَى) = Syibhul Jumlah.',
  },
  {
    sentence: 'الْعُمْرَةُ فُرْصَةٌ عَظِيْمَةٌ',
    highlight: 'فُرْصَةٌ',
    meaning: 'Umrah adalah kesempatan yang agung',
    type: 'Khabar Mufrad' as const,
    hint: 'Halaman 23: Kata فُرْصَةٌ berdiri sebagai satu kata benda tunggal (Khabar Mufrad).',
  },
  {
    sentence: 'رَمَضَانُ أَقْبَلَ',
    highlight: 'أَقْبَلَ',
    meaning: 'Bulan Ramadhan telah tiba',
    type: 'Khabar Jumlah' as const,
    hint: 'Halaman 23: أَقْبَلَ adalah Fi\'il Madhi yang mengandung Fa\'il tersembunyi (هو), sehingga menjadi Khabar Jumlah Fi\'liyyah.',
  },
  {
    sentence: 'الْحَاجَّانِ مَلَابِسُهُمَا جَدِيْدَةٌ',
    highlight: 'مَلَابِسُهُمَا جَدِيْدَةٌ',
    meaning: 'Dua jamaah haji itu pakaian keduanya baru',
    type: 'Khabar Jumlah' as const,
    hint: 'Halaman 23-24: Khabar Jumlah Ismiyyah dengan Dhamir Rabith هُمَا yang cocok untuk mutsanna.',
  },
];

// Game 4: Rangkai Huruf (صل بين الحروف - PDF Halaman 27)
const LETTER_CONNECT_PUZZLES = [
  {
    id: 1,
    letters: 'ع   ر   ف   ا   ت',
    correct: 'عَرَفَات',
    meaning: 'Padang Arafah (tempat wukuf 9 Dzulhijjah)',
    options: ['عَرَفَات', 'عُمْرَة', 'مُزْدَلِفَة', 'رَكْعَتَيْن'],
  },
  {
    id: 2,
    letters: 'ي   ص   و   م',
    correct: 'يَصُوْمُ',
    meaning: 'Dia sedang berpuasa',
    options: ['يَطُوْفُ', 'يَصُوْمُ', 'يَشْعُرُ', 'يَحُجُّ'],
  },
  {
    id: 3,
    letters: 'ط   و   ا   ف',
    correct: 'طَوَاف',
    meaning: 'Thawaf (mengelilingi Ka\'bah)',
    options: ['طَائِرَة', 'سَعْي', 'طَوَاف', 'مِيْقَات'],
  },
  {
    id: 4,
    letters: 'ر   أ   س   ي',
    correct: 'رَأْسِيْ',
    meaning: 'Kepalaku (dari kata رَأْسٌ + ي)',
    options: ['رَمْي', 'رَمَضَان', 'رَأْسِيْ', 'سُرُوْر'],
  },
  {
    id: 5,
    letters: 'ش   ر   و   ق',
    correct: 'شُرُوْق',
    meaning: 'Terbitnya matahari (Syuruq)',
    options: ['شَرِبَ', 'سُرُوْر', 'شُرُوْق', 'أَشْوَاط'],
  },
];

export const GamesView: React.FC = () => {
  const { awardXP, markSessionActivity } = useAuth();
  const [activeGame, setActiveGame] = useState<'tebak' | 'susun' | 'sortir' | 'rangkai'>('tebak');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // ================= GAME 1: TEBAK CEPAT =================
  const [tebakTimeLeft, setTebakTimeLeft] = useState<number>(30);
  const [tebakIsRunning, setTebakIsRunning] = useState<boolean>(false);
  const [tebakScore, setTebakScore] = useState<number>(0);
  const [tebakCombo, setTebakCombo] = useState<number>(0);
  const [tebakCurrentQ, setTebakCurrentQ] = useState<{
    arabic: string;
    transliteration: string;
    correctMeaning: string;
    options: string[];
  } | null>(null);
  const [tebakFeedback, setTebakFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [tebakGameOver, setTebakGameOver] = useState<boolean>(false);
  const [tebakHighScore, setTebakHighScore] = useState<number>(() => {
    return Number(localStorage.getItem('albayan_tebak_highscore') || '0');
  });

  // ================= GAME 2: SUSUN PARAGRAF SHALIH & KALIMAT =================
  const [susunSubMode, setSusunSubMode] = useState<'paragraf' | 'kalimat'>('paragraf');
  const [shalihItems, setShalihItems] = useState(SHALIH_PARAGRAPH_INITIAL);
  const [shalihStatus, setShalihStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const [scrambleIndex, setScrambleIndex] = useState<number>(0);
  const [selectedTokens, setSelectedTokens] = useState<string[]>([]);
  const [availableTokens, setAvailableTokens] = useState<string[]>([]);
  const [scrambleStatus, setScrambleStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [scrambleScore, setScrambleScore] = useState<number>(0);

  // ================= GAME 3: SORTIR ANWA'UL KHABAR =================
  const [sortIndex, setSortIndex] = useState<number>(0);
  const [sortScore, setSortScore] = useState<number>(0);
  const [sortStatus, setSortStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [sortGameOver, setSortGameOver] = useState<boolean>(false);

  // ================= GAME 4: RANGKAI HURUF (HAL. 27) =================
  const [rangkaiIndex, setRangkaiIndex] = useState<number>(0);
  const [rangkaiSelected, setRangkaiSelected] = useState<string | null>(null);
  const [rangkaiScore, setRangkaiScore] = useState<number>(0);
  const [rangkaiDone, setRangkaiDone] = useState<boolean>(false);

  const handlePronounce = (text: string) => {
    speakArabic(text, { speed: 'slow' });
  };

  // ---------------- GAME 1 LOGIC ----------------
  const generateTebakQuestion = () => {
    const randomIdx = Math.floor(Math.random() * MUFRODAT_DATA.length);
    const target = MUFRODAT_DATA[randomIdx];

    const distractors: string[] = [];
    while (distractors.length < 3) {
      const distIdx = Math.floor(Math.random() * MUFRODAT_DATA.length);
      const distMeaning = MUFRODAT_DATA[distIdx].meaning;
      if (distMeaning !== target.meaning && !distractors.includes(distMeaning)) {
        distractors.push(distMeaning);
      }
    }

    const options = [target.meaning, ...distractors].sort(() => Math.random() - 0.5);

    setTebakCurrentQ({
      arabic: target.arabic,
      transliteration: target.transliteration,
      correctMeaning: target.meaning,
      options,
    });
    setTebakFeedback(null);
  };

  const startTebakGame = () => {
    playTone('click', soundEnabled);
    setTebakScore(0);
    setTebakCombo(0);
    setTebakTimeLeft(30);
    setTebakGameOver(false);
    setTebakIsRunning(true);
    generateTebakQuestion();
  };

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (tebakIsRunning && tebakTimeLeft > 0) {
      timer = setInterval(() => {
        setTebakTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (tebakIsRunning && tebakTimeLeft === 0) {
      setTebakIsRunning(false);
      setTebakGameOver(true);
      playTone('win', soundEnabled);
      const earnedXP = Math.max(10, Math.floor(tebakScore / 5));
      awardXP(earnedXP);

      if (tebakScore > tebakHighScore) {
        setTebakHighScore(tebakScore);
        localStorage.setItem('albayan_tebak_highscore', tebakScore.toString());
      }
    }
    return () => clearInterval(timer);
  }, [tebakIsRunning, tebakTimeLeft, tebakScore, tebakHighScore, soundEnabled, awardXP]);

  const handleTebakAnswer = (selectedMeaning: string) => {
    if (!tebakIsRunning || !tebakCurrentQ) return;
    void markSessionActivity('p1', 's3');

    if (selectedMeaning === tebakCurrentQ.correctMeaning) {
      playTone('correct', soundEnabled);
      const comboBonus = Math.min(tebakCombo * 10, 50);
      setTebakScore((prev) => prev + 100 + comboBonus);
      setTebakCombo((prev) => prev + 1);
      setTebakFeedback('correct');
      setTimeout(() => generateTebakQuestion(), 400);
    } else {
      playTone('wrong', soundEnabled);
      setTebakCombo(0);
      setTebakFeedback('wrong');
      setTimeout(() => generateTebakQuestion(), 600);
    }
  };

  // ---------------- GAME 2A: SHALIH PARAGRAPH ORDERING ----------------
  const moveShalihItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= shalihItems.length) return;
    playTone('click', soundEnabled);
    const copy = [...shalihItems];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    setShalihItems(copy);
    setShalihStatus('idle');
  };

  const checkShalihOrder = () => {
    void markSessionActivity('p3', 's3');
    const isOk = shalihItems.every((item, idx) => item.id === SHALIH_CORRECT_ORDER[idx]);
    if (isOk) {
      playTone('win', soundEnabled);
      setShalihStatus('correct');
      awardXP(30);
    } else {
      playTone('wrong', soundEnabled);
      setShalihStatus('wrong');
    }
  };

  // ---------------- GAME 2B: WORD SCRAMBLE ----------------
  const currentScramble = SCRAMBLE_QUESTIONS[scrambleIndex];

  useEffect(() => {
    if (currentScramble) {
      const shuffled = [...currentScramble.scrambledTokens].sort(() => Math.random() - 0.5);
      setAvailableTokens(shuffled);
      setSelectedTokens([]);
      setScrambleStatus('idle');
    }
  }, [scrambleIndex, currentScramble]);

  const handleSelectToken = (token: string, tokenIndex: number) => {
    playTone('click', soundEnabled);
    setSelectedTokens([...selectedTokens, token]);
    setAvailableTokens(availableTokens.filter((_, idx) => idx !== tokenIndex));
    setScrambleStatus('idle');
  };

  const handleDeselectToken = (token: string, tokenIndex: number) => {
    playTone('click', soundEnabled);
    setSelectedTokens(selectedTokens.filter((_, idx) => idx !== tokenIndex));
    setAvailableTokens([...availableTokens, token]);
    setScrambleStatus('idle');
  };

  const checkScrambleSentence = () => {
    void markSessionActivity('p3', 's3');
    const isCorrect =
      selectedTokens.length === currentScramble.correctTokens.length &&
      selectedTokens.every((token, idx) => token === currentScramble.correctTokens[idx]);

    if (isCorrect) {
      playTone('win', soundEnabled);
      setScrambleStatus('correct');
      setScrambleScore((prev) => prev + 50);
      awardXP(25);
    } else {
      playTone('wrong', soundEnabled);
      setScrambleStatus('wrong');
    }
  };

  const nextScrambleQuestion = () => {
    playTone('click', soundEnabled);
    setScrambleIndex((prev) => (prev + 1) % SCRAMBLE_QUESTIONS.length);
  };

  // ---------------- GAME 3 LOGIC ----------------
  const currentSortItem = KHABAR_SORT_ITEMS[sortIndex];

  const handleSortChoice = (choice: 'Khabar Mufrad' | 'Khabar Jumlah' | 'Syibhul Jumlah') => {
    if (sortGameOver || !currentSortItem) return;
    void markSessionActivity('p4', 's3');

    if (choice === currentSortItem.type) {
      playTone('correct', soundEnabled);
      setSortStatus('correct');
      setSortScore((prev) => prev + 30);
      awardXP(15);
    } else {
      playTone('wrong', soundEnabled);
      setSortStatus('wrong');
    }

    setTimeout(() => {
      if (sortIndex < KHABAR_SORT_ITEMS.length - 1) {
        setSortIndex((prev) => prev + 1);
        setSortStatus('idle');
      } else {
        setSortGameOver(true);
        playTone('win', soundEnabled);
        awardXP(40);
      }
    }, 1100);
  };

  // ---------------- GAME 4 LOGIC ----------------
  const currentPuzzle = LETTER_CONNECT_PUZZLES[rangkaiIndex];

  const handleRangkaiPick = (opt: string) => {
    if (rangkaiSelected !== null) return;
    void markSessionActivity('p4', 's3');
    setRangkaiSelected(opt);
    if (opt === currentPuzzle.correct) {
      playTone('correct', soundEnabled);
      setRangkaiScore((prev) => prev + 20);
      awardXP(10);
    } else {
      playTone('wrong', soundEnabled);
    }
  };

  const handleNextRangkai = () => {
    playTone('click', soundEnabled);
    if (rangkaiIndex < LETTER_CONNECT_PUZZLES.length - 1) {
      setRangkaiIndex((prev) => prev + 1);
      setRangkaiSelected(null);
    } else {
      setRangkaiDone(true);
      playTone('win', soundEnabled);
      awardXP(25);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] p-6 sm:p-8 border border-amber-500/30 shadow-2xl shadow-sky-950/40 text-white">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-semibold mb-3">
              <Gamepad2 className="w-4 h-4 text-amber-400" />
              <span>Arena Game Interaktif • Buku Ajar الحَجُّ وَالْعُمْرَةُ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              4 Wahana Permainan Edukasi Haji & Umrah
            </h1>
            <p className="text-sm text-sky-200/80 mt-1 max-w-2xl">
              Taklukkan tantangan kecepatan kosakata, susun paragraf kisah Shalih (hlm. 26), klasifikasi Anwa'ul Khabar (hlm. 23), dan tebak sambung huruf hijaiyah (hlm. 27)!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 self-stretch md:self-auto justify-between md:justify-end">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-900 border border-sky-700/50 text-xs font-bold text-slate-200 transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-amber-400" />
                  <span>Efek Suara: Aktif</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-slate-400" />
                  <span>Efek Suara: Senyap</span>
                </>
              )}
            </button>

            <div className="px-3 py-1.5 rounded-xl bg-amber-950/70 border border-amber-500/40 text-[11px] text-amber-300 font-semibold">
              Pengembang: <span className="font-extrabold text-white">Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</span>
            </div>
          </div>
        </div>

        {/* 4 Game Selector Buttons */}
        <div className="relative z-10 mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { id: 'tebak' as const, num: 'Game 1', title: 'Tebak Cepat Mufrodat', icon: Zap },
            { id: 'susun' as const, num: 'Game 2', title: 'Susun Paragraf & Kalimat', icon: Shuffle },
            { id: 'sortir' as const, num: 'Game 3', title: "Sortir Anwa'ul Khabar", icon: Layers },
            { id: 'rangkai' as const, num: 'Game 4', title: 'Rangkai Huruf (Hlm. 27)', icon: Puzzle },
          ].map((g) => {
            const Icon = g.icon;
            const isActive = activeGame === g.id;
            return (
              <button
                key={g.id}
                onClick={() => {
                  playTone('click', soundEnabled);
                  setActiveGame(g.id);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold shadow-lg border-amber-300'
                    : 'bg-sky-950/60 border-sky-800/60 text-slate-200 hover:bg-sky-900/40'
                }`}
              >
                <div className={`p-2.5 rounded-xl ${isActive ? 'bg-slate-950 text-amber-400' : 'bg-sky-500/20 text-sky-300'}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] uppercase font-extrabold tracking-wider">{g.num}</div>
                  <div className="text-xs sm:text-sm font-bold leading-tight">{g.title}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================== */}
      {/* GAME 1: TEBAK CEPAT MUFRODAT */}
      {/* ============================================================== */}
      {activeGame === 'tebak' && (
        <div className="bg-white rounded-3xl border border-amber-500/20 shadow-xl overflow-hidden p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-2xl border border-amber-200">
                <Trophy className="w-5 h-5 text-amber-600" />
                <div>
                  <div className="text-[10px] font-bold text-amber-700 uppercase">Skor</div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">{tebakScore}</div>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200 text-xs">
                <Award className="w-4 h-4 text-sky-600" />
                <div>
                  <div className="text-[10px] text-slate-500 font-semibold">Rekor Tertinggi</div>
                  <div className="font-bold text-slate-800 tabular-nums">{tebakHighScore} Poin</div>
                </div>
              </div>

              {tebakCombo > 1 && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
                  <Flame className="w-4 h-4 fill-orange-500 text-orange-500" />
                  <span>Combo x{tebakCombo}!</span>
                </div>
              )}
            </div>

            <div className={`flex items-center gap-2 px-4 py-2 rounded-2xl border font-bold text-sm tabular-nums ${
              tebakTimeLeft <= 10 ? 'bg-rose-50 border-rose-300 text-rose-600' : 'bg-sky-50 border-sky-200 text-sky-800'
            }`}>
              <Timer className="w-4 h-4" />
              <span>{tebakTimeLeft} Detik</span>
            </div>
          </div>

          {!tebakIsRunning && !tebakGameOver && (
            <div className="text-center py-12 max-w-lg mx-auto">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 shadow-xl mb-5">
                <Zap className="w-10 h-10 fill-slate-950" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Tebak Cepat Kosakata Haji & Umrah</h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                Cocokkan kosakata dari Buku Ajar الحج والعمرة dengan artinya dalam 30 detik. Raih combo beruntun untuk bonus skor & XP!
              </p>
              <button
                onClick={startTebakGame}
                className="mt-6 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800 text-white font-extrabold text-sm shadow-xl cursor-pointer"
              >
                Mulai Tantangan Sekarang
              </button>
            </div>
          )}

          {tebakGameOver && (
            <div className="text-center py-10 max-w-md mx-auto">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
                <Trophy className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900">Permainan Selesai!</h3>
              <div className="my-5 p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-around border border-amber-500/30">
                <div>
                  <div className="text-xs text-slate-400">Total Skor</div>
                  <div className="text-2xl font-extrabold text-amber-400 tabular-nums">{tebakScore}</div>
                </div>
                <div className="w-px h-8 bg-slate-700" />
                <div>
                  <div className="text-xs text-slate-400">Bonus XP</div>
                  <div className="text-2xl font-extrabold text-sky-400 tabular-nums">+{Math.max(10, Math.floor(tebakScore / 5))} XP</div>
                </div>
              </div>
              <button
                onClick={startTebakGame}
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Mainkan Lagi</span>
              </button>
            </div>
          )}

          {tebakIsRunning && tebakCurrentQ && (
            <div className="py-6 max-w-2xl mx-auto space-y-6">
              <div className="p-8 rounded-3xl bg-gradient-to-br from-[#071a2e] to-[#061526] text-white text-center border-2 border-amber-400/40 shadow-xl relative">
                <button
                  onClick={() => handlePronounce(tebakCurrentQ.arabic)}
                  className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer"
                  title="Dengarkan Pelafalan"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">Pilih Arti yang Tepat:</p>
                <h3 className="font-arabic text-4xl sm:text-5xl font-bold my-4 text-amber-300 leading-relaxed">
                  {tebakCurrentQ.arabic}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 italic font-mono">"{tebakCurrentQ.transliteration}"</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {tebakCurrentQ.options.map((option, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleTebakAnswer(option)}
                    className="p-4 rounded-2xl border-2 border-slate-200 hover:border-amber-500 hover:bg-amber-50/50 text-slate-800 font-bold text-sm text-left transition-all cursor-pointer flex items-center justify-between"
                  >
                    <span>{option}</span>
                    <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-xs text-slate-500 shrink-0">
                      {idx + 1}
                    </span>
                  </button>
                ))}
              </div>

              {tebakFeedback && (
                <div className={`p-3 rounded-xl text-center text-xs font-bold flex items-center justify-center gap-2 ${
                  tebakFeedback === 'correct' ? 'bg-sky-100 text-sky-900 border border-sky-300' : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}>
                  {tebakFeedback === 'correct' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-sky-600" />
                      <span>Mumtaz! Jawaban Benar (+100 Poin)</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-600" />
                      <span>Kurang Tepat, coba fokus lagi!</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* GAME 2: SUSUN PARAGRAF SHALIH (HLM. 26) & SUSUN KALIMAT */}
      {/* ============================================================== */}
      {activeGame === 'susun' && (
        <div className="bg-white rounded-3xl border border-amber-500/20 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Latihan Tartibul Jumal (Halaman 26) & Susun Kalimat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih mode Susun Paragraf 6 kalimat kisah Shalih atau Susun Kata Kalimat Haji & Umrah.
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setSusunSubMode('paragraf')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  susunSubMode === 'paragraf' ? 'bg-sky-700 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Paragraf Shalih (Hlm. 26)
              </button>
              <button
                onClick={() => setSusunSubMode('kalimat')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  susunSubMode === 'kalimat' ? 'bg-sky-700 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Susun Kata Kalimat ({scrambleScore} Poin)
              </button>
            </div>
          </div>

          {susunSubMode === 'paragraf' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                <span className="font-bold">Misi Halaman 26 (رَتِّبْ هٰذِهِ الْجُمْلَةَ لِتَكُوْنَ فِقْرَةً كَامِلَةً): </span>
                Geser naik/turun 6 kalimat acak berikut agar membentuk kisah utuh perjalanan Ramadhan Shalih di Makkah!
              </div>

              <div className="space-y-2.5">
                {shalihItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="w-7 h-7 rounded-xl bg-sky-700 text-white font-bold text-xs flex items-center justify-center tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => moveShalihItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-sky-50 disabled:opacity-30 cursor-pointer"
                          title="Geser ke Atas"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveShalihItem(idx, 1)}
                          disabled={idx === shalihItems.length - 1}
                          className="p-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-sky-50 disabled:opacity-30 cursor-pointer"
                          title="Geser ke Bawah"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 text-right space-y-1">
                      <p className="font-arabic text-xl font-bold text-slate-900" dir="rtl">
                        {item.arabic}
                      </p>
                      <p className="text-xs text-slate-500 text-left">{item.indo}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={() => {
                    setShalihItems(SHALIH_PARAGRAPH_INITIAL);
                    setShalihStatus('idle');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Acak Ulang</span>
                </button>
                <button
                  onClick={checkShalihOrder}
                  className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm cursor-pointer flex items-center gap-2 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Periksa Urutan Paragraf (+30 XP)</span>
                </button>
              </div>

              {shalihStatus === 'correct' && (
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 text-sky-950 text-xs space-y-1">
                  <div className="font-bold text-sm flex items-center gap-1.5 text-sky-800">
                    <CheckCircle2 className="w-5 h-5 text-sky-600" />
                    <span>Mumtaz! Urutan paragraf (3 → 5 → 2 → 1 → 4 → 6) persis sesuai halaman 25!</span>
                  </div>
                  <button
                    onClick={() => handlePronounce(shalihItems.map((i) => i.arabic).join(' '))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-2 rounded-lg bg-white border border-sky-200 font-bold text-sky-800 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengarkan Paragraf Utuh</span>
                  </button>
                </div>
              )}

              {shalihStatus === 'wrong' && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    Urutan belum padu! Tips halaman 22: mulai dari ide pokok utama (Shalih mengisi liburan di Makkah & Madinah), lalu tempat tinggalnya di Makkah, pergi ke masjid sebelum Ashar, shalat Maghrib/Isya, lalu berbuka puasa.
                  </span>
                </div>
              )}
            </div>
          ) : (
            currentScramble && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      {currentScramble.bab} · Soal {scrambleIndex + 1}/{SCRAMBLE_QUESTIONS.length}
                    </span>
                    <p className="text-base font-bold text-slate-900 mt-1">"{currentScramble.translation}"</p>
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-slate-900 text-white min-h-[110px] flex flex-col justify-center items-center border-2 border-dashed border-sky-500/40">
                  {selectedTokens.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Klik kata di bawah dari kanan ke kiri untuk merangkai kalimat</p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-3 dir-rtl" dir="rtl">
                      {selectedTokens.map((token, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleDeselectToken(token, idx)}
                          className="px-4 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-arabic text-xl font-bold shadow-md cursor-pointer"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5 justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  {availableTokens.map((token, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectToken(token, idx)}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-sky-50 border-2 border-sky-600/30 text-sky-950 font-arabic text-xl font-bold cursor-pointer"
                    >
                      {token}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      setSelectedTokens([]);
                      setAvailableTokens([...currentScramble.scrambledTokens]);
                      setScrambleStatus('idle');
                    }}
                    className="px-4 py-2 text-xs font-bold text-slate-600 border border-slate-300 rounded-xl cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={checkScrambleSentence}
                      disabled={selectedTokens.length === 0}
                      className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                    >
                      Periksa Kalimat
                    </button>
                    {scrambleStatus === 'correct' && (
                      <button
                        onClick={nextScrambleQuestion}
                        className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs cursor-pointer flex items-center gap-1"
                      >
                        <span>Berikutnya</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {scrambleStatus === 'correct' && (
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-300 text-xs text-sky-950">
                    <strong>Sahih (+25 XP):</strong> {currentScramble.grammarNote}
                  </div>
                )}
                {scrambleStatus === 'wrong' && (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-xs text-rose-950">
                    Susunan kata belum sesuai kaidah. Coba periksa posisi kata kerja/subjek dan keterangan tempatnya!
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* GAME 3: SORTIR ANWA'UL KHABAR (HALAMAN 23-24) */}
      {/* ============================================================== */}
      {activeGame === 'sortir' && currentSortItem && (
        <div className="bg-white rounded-3xl border border-amber-500/20 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold text-sky-800 bg-sky-100 px-3 py-1 rounded-full">
                Qawa'id Halaman 23–24: أَنْوَاعُ الْخَبَرِ
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">
                Klasifikasi Khabar: Mufrad, Jumlah, atau Syibhul Jumlah?
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                Kalimat {sortIndex + 1} / {KHABAR_SORT_ITEMS.length}
              </span>
              <div className="bg-sky-100 text-sky-900 font-bold px-3 py-1 rounded-full text-xs tabular-nums">
                Skor: {sortScore}
              </div>
            </div>
          </div>

          {!sortGameOver ? (
            <div className="max-w-2xl mx-auto space-y-6 py-2">
              <div className="p-7 rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] text-white text-center border-2 border-sky-400/40 shadow-xl relative">
                <button
                  onClick={() => handlePronounce(currentSortItem.sentence)}
                  className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-amber-300 cursor-pointer"
                  title="Dengarkan Kalimat"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                  Tentukan Jenis Khabar yang Digarisbawahi:
                </p>
                <h3 className="font-arabic text-3xl sm:text-4xl font-bold my-4 text-white leading-loose" dir="rtl">
                  {currentSortItem.sentence}
                </h3>
                <div className="inline-block px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-arabic text-xl font-extrabold">
                  Khabar: {currentSortItem.highlight}
                </div>
                <p className="text-xs sm:text-sm text-sky-200 mt-3">"{currentSortItem.meaning}"</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <button
                  onClick={() => handleSortChoice('Khabar Mufrad')}
                  className="p-5 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-400/50 text-sky-950 font-bold transition-all cursor-pointer flex flex-col items-center text-center"
                >
                  <span className="font-arabic text-xl font-bold text-sky-800">خَبَرٌ مُفْرَدٌ</span>
                  <span className="text-sm font-extrabold mt-1">Khabar Mufrad</span>
                  <span className="text-[10px] text-sky-700 font-normal mt-0.5">1 kata tunggal</span>
                </button>

                <button
                  onClick={() => handleSortChoice('Khabar Jumlah')}
                  className="p-5 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-400/50 text-amber-950 font-bold transition-all cursor-pointer flex flex-col items-center text-center"
                >
                  <span className="font-arabic text-xl font-bold text-amber-800">خَبَرٌ جُمْلَةٌ</span>
                  <span className="text-sm font-extrabold mt-1">Khabar Jumlah</span>
                  <span className="text-[10px] text-amber-700 font-normal mt-0.5">Ismiyyah / Fi'liyyah</span>
                </button>

                <button
                  onClick={() => handleSortChoice('Syibhul Jumlah')}
                  className="p-5 rounded-2xl bg-blue-50 hover:bg-blue-100 border-2 border-blue-400/50 text-blue-950 font-bold transition-all cursor-pointer flex flex-col items-center text-center"
                >
                  <span className="font-arabic text-xl font-bold text-blue-800">شِبْهُ الْجُمْلَةِ</span>
                  <span className="text-sm font-extrabold mt-1">Syibhul Jumlah</span>
                  <span className="text-[10px] text-blue-700 font-normal mt-0.5">Jar Majrur / Dzaraf</span>
                </button>
              </div>

              {sortStatus !== 'idle' && (
                <div className={`p-4 rounded-2xl border text-xs ${
                  sortStatus === 'correct' ? 'bg-sky-50 border-sky-300 text-sky-950' : 'bg-rose-50 border-rose-300 text-rose-950'
                }`}>
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    {sortStatus === 'correct' ? <CheckCircle2 className="w-4 h-4 text-sky-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    <span>{sortStatus === 'correct' ? `Tepat! Ini adalah ${currentSortItem.type}` : `Belum tepat! Seharusnya ${currentSortItem.type}`}</span>
                  </div>
                  <p>{currentSortItem.hint}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-10 max-w-md mx-auto">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-sky-100 text-sky-800 flex items-center justify-center mb-4">
                <Trophy className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900">Analisis Khabar Selesai!</h3>
              <p className="text-slate-600 text-sm mt-1">Skor Anda: <strong>{sortScore}</strong> (+40 XP bonus)</p>
              <button
                onClick={() => {
                  setSortIndex(0);
                  setSortScore(0);
                  setSortStatus('idle');
                  setSortGameOver(false);
                }}
                className="mt-5 w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer"
              >
                Mainkan Ulang
              </button>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* GAME 4: RANGKAI HURUF / صِلْ بَيْنَ الْحُرُوْفِ (HALAMAN 27) */}
      {/* ============================================================== */}
      {activeGame === 'rangkai' && (
        <div className="bg-white rounded-3xl border border-amber-500/20 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-full">
                Latihan Halaman 27: صِلْ بَيْنَ الْحُرُوْفِ لِتُصْبِحَ كَلِمَةً
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">
                Rangkai Huruf Terpisah Menjadi Kata Bermakna
              </h2>
            </div>
            <div className="text-xs font-bold text-sky-900 bg-sky-100 px-3 py-1 rounded-full tabular-nums">
              Skor: {rangkaiScore}
            </div>
          </div>

          {!rangkaiDone ? (
            <div className="max-w-xl mx-auto space-y-6 py-2">
              <div className="p-8 rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] text-white text-center border-2 border-amber-400/40 shadow-xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                  Soal {rangkaiIndex + 1} dari {LETTER_CONNECT_PUZZLES.length} · Rangkai Huruf Berikut:
                </p>
                <div className="font-arabic text-4xl sm:text-5xl font-bold text-amber-300 my-5 tracking-widest" dir="rtl">
                  {currentPuzzle.letters}
                </div>
                <p className="text-xs text-sky-200">Petunjuk Arti: <strong>{currentPuzzle.meaning}</strong></p>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {currentPuzzle.options.map((opt) => {
                  const isChosen = rangkaiSelected === opt;
                  const isRight = opt === currentPuzzle.correct;
                  let cls = 'bg-slate-50 border-slate-200 text-slate-900 hover:border-sky-400';
                  if (rangkaiSelected !== null) {
                    if (isRight) cls = 'bg-sky-100 border-sky-500 text-sky-950 font-extrabold';
                    else if (isChosen) cls = 'bg-rose-100 border-rose-400 text-rose-900';
                  }

                  return (
                    <button
                      key={opt}
                      disabled={rangkaiSelected !== null}
                      onClick={() => handleRangkaiPick(opt)}
                      className={`p-5 rounded-2xl border-2 font-arabic text-3xl font-bold transition-all cursor-pointer ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {rangkaiSelected !== null && (
                <div className="flex items-center justify-between p-4 rounded-2xl bg-sky-50 border border-sky-200">
                  <div className="text-xs text-sky-950 font-bold">
                    {rangkaiSelected === currentPuzzle.correct
                      ? `Mumtaz! Kata "${currentPuzzle.correct}" berhasil dirangkai (+10 XP)`
                      : `Jawaban tepat adalah "${currentPuzzle.correct}"`}
                  </div>
                  <button
                    onClick={handleNextRangkai}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1"
                  >
                    <span>{rangkaiIndex < LETTER_CONNECT_PUZZLES.length - 1 ? 'Berikutnya' : 'Selesai'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-10 max-w-md mx-auto">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
                <Trophy className="w-10 h-10" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900">Semua 5 Kata Halaman 27 Tuntas!</h3>
              <p className="text-sm text-slate-600 mt-1">
                عَرَفَات، يَصُوْمُ، طَوَاف، رَأْسِيْ، شُرُوْق — Skor: <strong>{rangkaiScore}</strong> (+25 XP Bonus)
              </p>
              <button
                onClick={() => {
                  setRangkaiIndex(0);
                  setRangkaiSelected(null);
                  setRangkaiScore(0);
                  setRangkaiDone(false);
                }}
                className="mt-5 w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm cursor-pointer"
              >
                Mainkan Ulang
              </button>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl bg-[#071a2e] border border-sky-900/60 p-4 text-center text-xs text-sky-200">
        Arena Game Interaktif Al-Bayan • Buku Ajar <strong className="text-amber-300">الحَجُّ وَالْعُمْرَةُ</strong> • Hak Cipta © 2026 <strong className="text-amber-300">Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil</strong>
      </div>
    </div>
  );
};
