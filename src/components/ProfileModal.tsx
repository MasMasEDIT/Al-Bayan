import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  X,
  UserPen,
  Loader2,
  Check,
  GraduationCap,
  BookOpenCheck,
  Building2,
  Bookmark,
} from 'lucide-react';

interface ProfileModalProps {
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
  const { userProfile, updateUserProfile } = useAuth();
  const isGuru = userProfile?.role === 'guru';
  const isObserver = userProfile?.role === 'observer';

  const [displayName, setDisplayName] = useState<string>(userProfile?.displayName || '');
  const [schoolName, setSchoolName] = useState<string>(userProfile?.schoolName || '');
  const [kelas, setKelas] = useState<string>(userProfile?.kelas || '');
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (displayName.trim().length < 1) {
      setFeedback({ type: 'err', text: 'Nama lengkap tidak boleh kosong.' });
      return;
    }

    setSaving(true);
    try {
      const res = await updateUserProfile({
        displayName,
        schoolName,
        kelas,
      });

      if (res.ok) {
        setFeedback({
          type: 'ok',
          text: isGuru
            ? 'Nama profil guru & nama pengampu kelas berhasil diperbarui.'
            : isObserver
              ? 'Nama profil Dosen Pengampu / Observer berhasil diperbarui.'
              : 'Nama profil berhasil diperbarui dan disinkronkan.',
        });
        window.setTimeout(() => {
          onClose();
        }, 700);
      } else {
        setFeedback({ type: 'err', text: res.error || 'Gagal menyimpan perubahan profil.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white px-6 py-5 flex items-center justify-between gap-3 border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isGuru ? 'bg-amber-400 text-slate-950' : 'bg-sky-600 text-white'
              }`}
            >
              <UserPen className="w-5 h-5" />
            </div>
            <div>
              <h2 id="profile-modal-title" className="font-display font-extrabold text-base">
                Ubah Profil {isGuru ? 'Guru' : isObserver ? 'Dosen / Observer' : 'Siswa'}
              </h2>
              <p className="text-xs text-sky-200">
                Perbarui nama tampilan Anda di Al-Bayan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal profil"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
            <div className="min-w-0">
              <p className="text-slate-500">Email Akun</p>
              <p className="font-semibold text-slate-800 truncate">
                {userProfile?.email || '-'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold shrink-0 ${
                isGuru
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : isObserver
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-sky-100 text-sky-900 border border-sky-200'
              }`}
            >
              {isGuru ? (
                <>
                  <BookOpenCheck className="w-3.5 h-3.5" />
                  <span>Guru</span>
                </>
              ) : isObserver ? (
                <>
                  <BookOpenCheck className="w-3.5 h-3.5" />
                  <span>Observer</span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Siswa</span>
                </>
              )}
            </span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-display-name"
              className="block text-xs font-bold text-slate-800"
            >
              Nama Lengkap / Nama Tampilan <span className="text-rose-600">*</span>
            </label>
            <input
              id="profile-display-name"
              type="text"
              required
              minLength={1}
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={
                isGuru
                  ? 'Contoh: Ust. Ahmad Fauzi, S.Pd.I'
                  : isObserver
                    ? 'Contoh: Moh. Fery Fauzi, S.Pd., M.Pd.I.'
                    : 'Contoh: Muhammad Khalil'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              {isGuru
                ? 'Nama ini tampil di Dashboard Guru, kelas yang Anda buat, dan laporan PDF.'
                : isObserver
                  ? 'Nama ini tampil di Portal Observer dan catatan supervisi dosen pengampu.'
                  : 'Nama ini tampil di profil belajar Anda dan rekap absensi/nilai guru.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-school-name"
                className="flex items-center gap-1 text-xs font-bold text-slate-700"
              >
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                <span>{isObserver ? 'Program Studi / Instansi' : 'Madrasah / Sekolah'}</span>
              </label>
              <input
                id="profile-school-name"
                type="text"
                maxLength={120}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder={isObserver ? 'Pendidikan Bahasa Arab' : 'Madrasah Aliyah'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-kelas-name"
                className="flex items-center gap-1 text-xs font-bold text-slate-700"
              >
                <Bookmark className="w-3.5 h-3.5 text-slate-500" />
                <span>{isGuru ? 'Jabatan / Mapel' : isObserver ? 'Mata Kuliah' : 'Kelas'}</span>
              </label>
              <input
                id="profile-kelas-name"
                type="text"
                maxLength={100}
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder={
                  isGuru
                    ? 'Guru Bahasa Arab MA'
                    : isObserver
                      ? 'Pembelajaran Bahasa Arab Berbasis Online'
                      : 'XII Agama 1'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || displayName.trim().length < 1}
              className="px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
