import React, { useState } from 'react';
import { QAWAID_DATA } from '../data/learningData';
import { useAuth } from '../context/AuthContext';
import { speakArabic } from '../lib/audio';
import {
  CheckCircle,
  Volume2,
  Check,
  X,
  HelpCircle,
  FlaskConical,
  BookOpen,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';

type KhabarMode = 'mufrad' | 'jumlah-ismiyyah' | 'jumlah-filiyyah' | 'jar-majrur' | 'dzaraf';

const AL_HAJJ_KHABAR_MODES: Record<
  KhabarMode,
  {
    label: string;
    arabType: string;
    khabar: string;
    trans: string;
    meaning: string;
    ruleNote: string;
  }
> = {
  mufrad: {
    label: 'أ. Khabar Mufrad',
    arabType: 'خَبَرٌ مُفْرَدٌ',
    khabar: 'مَسْرُوْرٌ فِي مَكَّةَ',
    trans: 'Al-haajju masruurun fii Makkah',
    meaning: 'Jamaah haji itu gembira di Makkah (مَسْرُوْرٌ = kata tunggal / Mufrad)',
    ruleNote:
      'Khabar Mufrad adalah kata tunggal (bukan kalimat dan bukan jar majrur/dzaraf) yang langsung memberi sifat/keterangan pada Mubtada\' "الْحَاجُّ".',
  },
  'jumlah-ismiyyah': {
    label: 'ب. Khabar Jumlah Ismiyyah',
    arabType: 'جُمْلَةٌ اسْمِيَّةٌ',
    khabar: 'ثِيَابُهُ بَيْضَاءُ',
    trans: 'Al-haajju tsiyaabuhu baidhaa-u',
    meaning: 'Jamaah haji itu pakaian ihramnya berwarna putih',
    ruleNote:
      'Tersusun dari Mubtada\' ke-2 (ثِيَابُهُ) + Khabar ke-2 (بَيْضَاءُ). Wajib menyertakan Dhamir Rabith "هُ" yang merujuk kembali kepada "الْحَاجُّ"!',
  },
  'jumlah-filiyyah': {
    label: 'ت. Khabar Jumlah Fi\'liyyah',
    arabType: 'جُمْلَةٌ فِعْلِيَّةٌ',
    khabar: 'يَطُوْفُ حَوْلَ الْكَعْبَةِ',
    trans: 'Al-haajju yathuufu haulal Ka\'bah',
    meaning: 'Jamaah haji itu sedang berthawaf mengelilingi Ka\'bah',
    ruleNote:
      'Diawali kata kerja Fi\'il Mudhari\' (يَطُوْفُ) yang di dalamnya terkandung Dhamir Mustatir (هُوَ) yang merujuk ke Mubtada\' "الْحَاجُّ".',
  },
  'jar-majrur': {
    label: 'ث. Jar Majrur (Syibhul Jumlah)',
    arabType: 'جَارٌّ وَمَجْرُوْرٌ',
    khabar: 'فِيْ مِنَى لِرَمْيِ الْجَمَرَاتِ',
    trans: 'Al-haajju fii Minaa liramyil jamaraat',
    meaning: 'Jamaah haji itu berada di Mina untuk melempar jumrah',
    ruleNote:
      'Khabar berbentuk Huruf Jar (فِيْ) + Isim Majrur (مِنَى) yang menyerupai kalimat utuh (Syibhul Jumlah).',
  },
  dzaraf: {
    label: 'ج. Dzaraf (Syibhul Jumlah)',
    arabType: 'ظَرْفُ الْمَكَانِ',
    khabar: 'خَلْفَ مَقَامِ إِبْرَاهِيْمَ',
    trans: 'Al-haajju khalfa Maqaami Ibraahiim',
    meaning: 'Jamaah haji itu berada di belakang Maqam Ibrahim',
    ruleNote:
      'Menggunakan kata keterangan tempat (Dzaraf Makan: خَلْفَ / حَوْلَ / بَيْنَ) sebagai Khabar Syibhul Jumlah.',
  },
};

export const QawaidView: React.FC = () => {
  const { recordLessonProgress, progressList, awardXP, markSessionActivity } = useAuth();
  const [selectedLessonId, setSelectedLessonId] = useState<string>(QAWAID_DATA[0].id);
  const [activeTab, setActiveTab] = useState<'modul' | 'lab'>('lab');
  const [quizAnswers, setQuizAnswers] = useState<{ [qIndex: number]: number }>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);

  // Simulator 1: Pembangun Khabar "الحاج" (PDF Halaman 27)
  const [khabarMode, setKhabarMode] = useState<KhabarMode>('mufrad');

  // Simulator 2: Kesesuaian Dhamir Rabith (PDF Halaman 24)
  const [subjectType, setSubjectType] = useState<'mufrad' | 'mutsanna' | 'jamak'>('mufrad');

  // Latihan Tulis Sendiri Halaman 27 (طواف، منى، المسجد، السعي)
  const [showWritePractice, setShowWritePractice] = useState<boolean>(false);
  const [p27Inputs, setP27Inputs] = useState<Record<string, { ismiyyah: string; filiyyah: string }>>(() => {
    try {
      const saved = localStorage.getItem('albayan_p27_writing');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [p27Saved, setP27Saved] = useState<boolean>(false);

  const currentLesson = QAWAID_DATA.find((l) => l.id === selectedLessonId) || QAWAID_DATA[0];
  const activeKhabar = AL_HAJJ_KHABAR_MODES[khabarMode];

  const handleOptionSelect = (qIdx: number, optIdx: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleCheckQuiz = async () => {
    void markSessionActivity('p4', 's2');
    setQuizSubmitted(true);
    let correct = 0;
    const questions = currentLesson.practiceQuestions || [];
    questions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) correct++;
    });

    const score = Math.round((correct / (questions.length || 1)) * 100);
    if (score >= 50) await awardXP(25);
    await recordLessonProgress({
      lessonId: currentLesson.id,
      category: 'qawaid',
      score,
      completed: true,
    });
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
  };

  const dhamirExample =
    subjectType === 'mufrad'
      ? {
          mubtada: 'الْحَاجُّ',
          khabar: 'مَلَابِسُهُ جَدِيْدَةٌ',
          rabith: 'هُ (Mufrad Mudzakkar)',
          meaning: 'Satu orang jamaah haji itu pakaiannya baru.',
        }
      : subjectType === 'mutsanna'
      ? {
          mubtada: 'الْحَاجَّانِ',
          khabar: 'مَلَابِسُهُمَا جَدِيْدَةٌ',
          rabith: 'هُمَا (Mutsanna / Dua Orang)',
          meaning: 'Dua orang jamaah haji itu pakaian keduanya baru.',
        }
      : {
          mubtada: 'الْحُجَّاجُ',
          khabar: 'مَلَابِسُهُمْ جَدِيْدَةٌ',
          rabith: 'هُمْ (Jamak)',
          meaning: 'Para jamaah haji itu pakaian mereka baru.',
        };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-500/20 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Lab Qawa'id: Anwa'ul Khabar & Kitabah
            </h1>
            <span className="font-arabic text-2xl text-sky-700 font-bold">
              أَنْوَاعُ الْخَبَرِ
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1.5">
            <span>Buku Ajar الحَجُّ وَالْعُمْرَةُ (Hlm. 21–27)</span>
            <span aria-hidden="true">·</span>
            <span>Lab Pembangun Kalimat & Dhamir Rabith</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 font-semibold">Diko Saputra, Akmalu Syauqi, &amp; Muhammad Khalil</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-2xl border border-slate-300/80">
          <button
            onClick={() => setActiveTab('lab')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === 'lab'
                ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-md'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-amber-300" />
            <span>Lab Khabar & Simulator</span>
          </button>

          <button
            onClick={() => setActiveTab('modul')}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === 'modul'
                ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-md'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Modul & Kuis Hlm. 21–27</span>
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 1: INTERACTIVE KHABAR LAB (HALAMAN 23-24 & 27) */}
      {/* ========================================================= */}
      {activeTab === 'lab' && (
        <div className="space-y-6">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#071a2e] via-[#0c2a4a] to-[#061526] text-white border border-amber-500/30 shadow-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Praktik Langsung Latihan Halaman 27
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              Pembangun Khabar Kata "الْحَاجُّ" (اِجْعَلْ كَلِمَةَ "الْحَاجُّ" مُبْتَدَأً!)
            </h2>
            <p className="text-xs text-sky-200/80 mt-1 max-w-2xl leading-relaxed">
              Pilih salah satu dari 5 jenis Khabar pada halaman 27 (Mufrad, Jumlah Ismiyyah, Jumlah Fi'liyyah, Jar Majrur, atau Dzaraf) dan lihat perubahan konstruksinya secara langsung!
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* SIMULATOR 1: 5 JENIS KHABAR "الحاج" */}
            <div className="bg-white rounded-3xl p-6 border border-amber-500/20 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Simulator 1 · Hlm. 27</span>
                  <h3 className="font-extrabold text-slate-900 text-base">Transformasi 5 Jenis Khabar</h3>
                </div>
                <button
                  onClick={() => {
                    speakArabic(`الْحَاجُّ ${activeKhabar.khabar}`);
                    void markSessionActivity('p4', 's2');
                  }}
                  className="p-2 rounded-xl bg-sky-50 text-sky-800 hover:bg-sky-100 cursor-pointer"
                  title="Dengarkan Kalimat"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(AL_HAJJ_KHABAR_MODES) as KhabarMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      setKhabarMode(mode);
                      void markSessionActivity('p4', 's2');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      khabarMode === mode
                        ? 'bg-sky-700 text-white border-sky-700 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    {AL_HAJJ_KHABAR_MODES[mode].label}
                  </button>
                ))}
              </div>

              <div className="p-6 rounded-2xl bg-slate-900 text-white text-center space-y-3">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  {activeKhabar.arabType}
                </span>
                <div className="flex flex-wrap items-center justify-center gap-3 dir-rtl text-2xl sm:text-3xl font-arabic font-bold" dir="rtl">
                  <span className="px-3.5 py-1.5 rounded-xl bg-sky-800 text-sky-100 border border-sky-400/40">
                    الْحَاجُّ
                  </span>
                  <span className="text-slate-400 font-sans text-lg">+</span>
                  <span className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold">
                    {activeKhabar.khabar}
                  </span>
                </div>
                <p className="text-xs text-sky-300 font-mono italic">"{activeKhabar.trans}"</p>
                <p className="text-xs sm:text-sm text-white font-semibold">{activeKhabar.meaning}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                <span className="font-bold">Bedah Kaidah Hlm. 23–24: </span>
                {activeKhabar.ruleNote}
              </div>
            </div>

            {/* SIMULATOR 2: DHAMIR RABITH HARMONIZER */}
            <div className="bg-white rounded-3xl p-6 border border-amber-500/20 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Simulator 2 · Hlm. 24</span>
                  <h3 className="font-extrabold text-slate-900 text-base">Keselarasan Dhamir Rabith (الضَّمِيْرُ الرَّابِطُ)</h3>
                </div>
                <button
                  onClick={() => {
                    speakArabic(`${dhamirExample.mubtada} ${dhamirExample.khabar}`);
                    void markSessionActivity('p4', 's2');
                  }}
                  className="p-2 rounded-xl bg-sky-50 text-sky-800 hover:bg-sky-100 cursor-pointer"
                  title="Dengarkan Kalimat"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl">
                {[
                  { id: 'mufrad' as const, label: 'Mufrad (Tunggal)' },
                  { id: 'mutsanna' as const, label: 'Mutsanna (Berdua)' },
                  { id: 'jamak' as const, label: 'Jamak (Banyak)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setSubjectType(opt.id);
                      void markSessionActivity('p4', 's2');
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      subjectType === opt.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="p-6 rounded-2xl bg-slate-900 text-white text-center space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-3 dir-rtl text-2xl sm:text-3xl font-arabic font-bold" dir="rtl">
                  <span className="px-3.5 py-1.5 rounded-xl bg-sky-800 text-sky-100 border border-sky-400/40">
                    {dhamirExample.mubtada}
                  </span>
                  <span className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold">
                    {dhamirExample.khabar}
                  </span>
                </div>
                <p className="text-xs font-bold text-amber-300">
                  Dhamir Rabith Pengikat: {dhamirExample.rabith}
                </p>
                <p className="text-xs sm:text-sm text-white font-semibold">{dhamirExample.meaning}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950">
                <span className="font-bold">Kaidah Emas Hlm. 24: </span>
                Khabar Jumlah wajib mengandung Dhamir pengikat yang sesuai dalam jenis (mudzakkar/muannats) dan jumlah (mufrad/mutsanna/jamak) dengan Mubtada\'-nya.
              </div>
            </div>
          </div>

          {/* Contoh Kalimat Ismiyyah & Fi'liyyah untuk 4 Kata Hlm. 27 */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Latihan Halaman 27: Jumlah Ismiyyah &amp; Fi&apos;liyyah (طَوَاف، مِنَى، الْمَسْجِد، السَّعْي)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik tombol audio untuk mendengar contoh kunci, atau aktifkan mode tulis untuk berlatih menyusun kalimatmu sendiri.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWritePractice((prev) => !prev)}
                className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs cursor-pointer self-start sm:self-auto"
              >
                {showWritePractice ? 'Lihat Kunci Contoh' : 'Tulis Kalimatmu Sendiri'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[
                {
                  word: 'طَوَاف',
                  ismiyyah: 'الطَّوَافُ حَوْلَ الْكَعْبَةِ سَبْعَةُ أَشْوَاطٍ',
                  filiyyah: 'يَطُوْفُ الْحَاجُّ حَوْلَ الْكَعْبَةِ بِخُشُوْعٍ',
                },
                {
                  word: 'مِنَى',
                  ismiyyah: 'مِنَى مَكَانُ رَمْيِ الْجَمَرَاتِ فِي الْحَجِّ',
                  filiyyah: 'يَبِيْتُ الْحُجَّاجُ فِيْ مِنَى ثَلَاثَ لَيَالٍ',
                },
                {
                  word: 'الْمَسْجِد',
                  ismiyyah: 'الْمَسْجِدُ الْحَرَامُ وَاسِعٌ وَجَمِيْلٌ',
                  filiyyah: 'يُصَلِّي صَالِحٌ الْمَغْرِبَ فِي الْمَسْجِدِ',
                },
                {
                  word: 'السَّعْي',
                  ismiyyah: 'السَّعْيُ بَيْنَ الصَّفَا وَالْمَرْوَةِ رُكْنُ الْعُمْرَةِ',
                  filiyyah: 'يَسْعَى سَعِيْدٌ بَيْنَ الصَّفَا وَالْمَرْوَةِ',
                },
              ].map((row) => (
                <div key={row.word} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-900 font-arabic font-bold text-base">
                      Kata: {row.word}
                    </span>
                  </div>
                  {showWritePractice ? (
                    <div className="space-y-2">
                      <div>
                        <label className="text-[10px] font-bold text-amber-800 uppercase block mb-1">
                          Jumlah Ismiyyah (Diawali Isim):
                        </label>
                        <input
                          type="text"
                          dir="rtl"
                          value={p27Inputs[row.word]?.ismiyyah || ''}
                          onChange={(e) => {
                            setP27Saved(false);
                            setP27Inputs((prev) => ({
                              ...prev,
                              [row.word]: { ...prev[row.word], ismiyyah: e.target.value, filiyyah: prev[row.word]?.filiyyah || '' },
                            }));
                          }}
                          placeholder={`Contoh: ${row.ismiyyah}`}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-arabic text-base text-slate-900 focus:outline-none focus:border-sky-600"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-sky-800 uppercase block mb-1">
                          Jumlah Fi&apos;liyyah (Diawali Fi&apos;il):
                        </label>
                        <input
                          type="text"
                          dir="rtl"
                          value={p27Inputs[row.word]?.filiyyah || ''}
                          onChange={(e) => {
                            setP27Saved(false);
                            setP27Inputs((prev) => ({
                              ...prev,
                              [row.word]: { ismiyyah: prev[row.word]?.ismiyyah || '', filiyyah: e.target.value },
                            }));
                          }}
                          placeholder={`Contoh: ${row.filiyyah}`}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-arabic text-base text-slate-900 focus:outline-none focus:border-sky-600"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                        <button onClick={() => speakArabic(row.ismiyyah)} className="p-1 text-sky-700 cursor-pointer" title="Dengar">
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="text-right">
                          <span className="text-[10px] font-bold text-amber-700 uppercase">Jumlah Ismiyyah</span>
                          <p className="font-arabic text-lg font-bold text-slate-900" dir="rtl">{row.ismiyyah}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                        <button onClick={() => speakArabic(row.filiyyah)} className="p-1 text-sky-700 cursor-pointer" title="Dengar">
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="text-right">
                          <span className="text-[10px] font-bold text-sky-700 uppercase">Jumlah Fi&apos;liyyah</span>
                          <p className="font-arabic text-lg font-bold text-slate-900" dir="rtl">{row.filiyyah}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            {showWritePractice && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem('albayan_p27_writing', JSON.stringify(p27Inputs));
                    setP27Saved(true);
                    void markSessionActivity('p4', 's2');
                    void awardXP(15);
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs cursor-pointer"
                >
                  Simpan Latihan Menulis (+15 XP)
                </button>
                {p27Saved && (
                  <span className="text-xs font-bold text-emerald-700">
                    Kalimat latihan Halaman 27 berhasil disimpan!
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm text-slate-900">Uji Pemahaman Anwa'ul Khabar & Kitabah</h4>
              <p className="text-xs text-slate-500">Pelajari seluruh kaidah lengkap dan kerjakan kuis berhadiah +25 XP.</p>
            </div>
            <button
              onClick={() => setActiveTab('modul')}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md cursor-pointer flex items-center gap-2"
            >
              <span>Buka Modul & Kuis Qawa'id</span>
              <ArrowRight className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* SECTION 2: MODUL KAIDAH & LATIHAN */}
      {/* ========================================================= */}
      {activeTab === 'modul' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
              Modul Kitabah & Qawa'id (Hlm. 19–27)
            </p>
            {QAWAID_DATA.map((lesson) => {
              const isSelected = lesson.id === currentLesson.id;
              const completed = progressList.some((p) => p.lessonId === lesson.id && p.completed);

              return (
                <button
                  key={lesson.id}
                  onClick={() => {
                    setSelectedLessonId(lesson.id);
                    handleResetQuiz();
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-sky-900 text-white border-sky-900 shadow-md'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-sky-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="pr-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase ${
                          isSelected ? 'bg-amber-400 text-slate-950' : 'bg-amber-50 text-amber-800 border border-amber-200/50'
                        }`}
                      >
                        {lesson.chapter}
                      </span>
                      {completed && (
                        <span className="flex items-center gap-1 text-[10px] text-sky-400 font-bold">
                          <CheckCircle className="w-3 h-3" />
                          Lulus
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-sm mt-1">{lesson.title}</h3>
                    <p className={`text-[11px] mt-0.5 line-clamp-1 ${isSelected ? 'text-sky-200' : 'text-slate-500'}`}>
                      {lesson.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-amber-800 font-bold bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200">
                  {currentLesson.chapter}
                </span>
                <span className="text-slate-400">{currentLesson.level}</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-2">{currentLesson.title}</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentLesson.content}</p>
            </div>

            <div className="space-y-5">
              {currentLesson.rules.map((rule, idx) => (
                <div key={idx} className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-sky-800 text-white text-xs flex items-center justify-center font-bold">
                      {idx + 1}
                    </span>
                    <span>{rule.ruleTitle}</span>
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed pl-8">{rule.explanation}</p>

                  <div className="pl-8 space-y-2 pt-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Contoh dari Buku Ajar:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {rule.examples.map((ex, exIdx) => (
                        <div key={exIdx} className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-right">
                            <button
                              onClick={() => {
                                speakArabic(ex.arabic);
                                void markSessionActivity('p4', 's2');
                              }}
                              className="p-1 rounded-lg text-sky-800 hover:bg-sky-50 cursor-pointer"
                              title="Dengarkan Contoh"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-arabic text-lg font-bold text-sky-950" dir="rtl">
                              {ex.arabic}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1 font-medium">{ex.meaning}</p>
                          {ex.note && <span className="text-[10px] text-amber-700 font-semibold mt-1">{ex.note}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {currentLesson.practiceQuestions && currentLesson.practiceQuestions.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-sky-700" />
                      <span>Uji Pemahaman ({currentLesson.practiceQuestions.length} Soal)</span>
                    </h3>
                  </div>

                  {quizSubmitted && (
                    <button
                      onClick={handleResetQuiz}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Ulangi Kuis</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {currentLesson.practiceQuestions.map((q, qIdx) => {
                    const selected = quizAnswers[qIdx];
                    const isCorrect = selected === q.correctIndex;
                    return (
                      <div key={qIdx} className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <p className="font-bold text-xs sm:text-sm text-slate-900">
                          {qIdx + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isChosen = selected === optIdx;
                            let style = 'bg-white border-slate-200 text-slate-700 hover:border-sky-300';
                            if (quizSubmitted) {
                              if (optIdx === q.correctIndex) style = 'bg-sky-100 border-sky-400 text-sky-950 font-bold';
                              else if (isChosen) style = 'bg-rose-100 border-rose-400 text-rose-950';
                            } else if (isChosen) {
                              style = 'bg-sky-700 text-white font-bold border-sky-700';
                            }
                            return (
                              <button
                                key={optIdx}
                                onClick={() => handleOptionSelect(qIdx, optIdx)}
                                disabled={quizSubmitted}
                                className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${style}`}
                              >
                                <span>{opt}</span>
                                {quizSubmitted && optIdx === q.correctIndex && <Check className="w-4 h-4 text-sky-700 shrink-0" />}
                                {quizSubmitted && isChosen && !isCorrect && <X className="w-4 h-4 text-rose-700 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                        {quizSubmitted && (
                          <div className={`p-3 rounded-xl text-xs ${isCorrect ? 'bg-sky-50 text-sky-900 border border-sky-200' : 'bg-rose-50 text-rose-900 border border-rose-200'}`}>
                            <span className="font-bold">{isCorrect ? 'Benar! ' : 'Kurang tepat. '}</span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!quizSubmitted && (
                  <button
                    onClick={handleCheckQuiz}
                    disabled={Object.keys(quizAnswers).length < currentLesson.practiceQuestions.length}
                    className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold text-xs shadow-md cursor-pointer"
                  >
                    Periksa Jawaban & Klaim +25 XP
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="text-center text-xs text-slate-400 pt-2">
        Al-Bayan • Lab Qawa'id Anwa'ul Khabar • Hak Cipta © 2026 Diko Saputra, Akmalu Syauqi, dan Muhammad Khalil
      </div>
    </div>
  );
};
