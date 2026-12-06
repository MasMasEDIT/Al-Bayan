import React, { useState } from 'react';
import { ClassMemberRecord, PertemuanId } from '../types';
import {
  X,
  UserCog,
  Trash2,
  Loader2,
  Check,
  AlertTriangle,
} from 'lucide-react';

interface EditStudentModalProps {
  member: ClassMemberRecord;
  onSave: (
    studentUid: string,
    updates: {
      displayName: string;
      attendance: Record<PertemuanId, boolean>;
      scores: Record<PertemuanId, number | null>;
      completedSessions: Record<PertemuanId, boolean>;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const MEETING_LABELS: { id: PertemuanId; label: string }[] = [
  { id: 'p1', label: "P1 · Istima'" },
  { id: 'p2', label: 'P2 · Kalam' },
  { id: 'p3', label: "P3 · Qira'ah" },
  { id: 'p4', label: 'P4 · Kitabah' },
];

export const EditStudentModal: React.FC<EditStudentModalProps> = ({
  member,
  onSave,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState<string>(member.displayName || '');
  const [attendance, setAttendance] = useState<Record<PertemuanId, boolean>>({
    p1: Boolean(member.attendance?.p1),
    p2: Boolean(member.attendance?.p2),
    p3: Boolean(member.attendance?.p3),
    p4: Boolean(member.attendance?.p4),
  });
  const [scoreInputs, setScoreInputs] = useState<Record<PertemuanId, string>>({
    p1: typeof member.scores?.p1 === 'number' ? String(member.scores.p1) : '',
    p2: typeof member.scores?.p2 === 'number' ? String(member.scores.p2) : '',
    p3: typeof member.scores?.p3 === 'number' ? String(member.scores.p3) : '',
    p4: typeof member.scores?.p4 === 'number' ? String(member.scores.p4) : '',
  });
  const [completedSessions, setCompletedSessions] = useState<Record<PertemuanId, boolean>>({
    p1: Boolean(member.completedSessions?.p1),
    p2: Boolean(member.completedSessions?.p2),
    p3: Boolean(member.completedSessions?.p3),
    p4: Boolean(member.completedSessions?.p4),
  });
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleScoreChange = (id: PertemuanId, raw: string) => {
    const cleaned = raw.replace(/[^0-9]/g, '');
    if (cleaned === '') {
      setScoreInputs((prev) => ({ ...prev, [id]: '' }));
      return;
    }
    const num = Math.min(100, Math.max(0, Number(cleaned)));
    setScoreInputs((prev) => ({ ...prev, [id]: String(num) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (displayName.trim().length < 1) {
      setErrorMsg('Nama murid tidak boleh kosong.');
      return;
    }

    const parsedScores: Record<PertemuanId, number | null> = {
      p1: scoreInputs.p1.trim() === '' ? null : Number(scoreInputs.p1),
      p2: scoreInputs.p2.trim() === '' ? null : Number(scoreInputs.p2),
      p3: scoreInputs.p3.trim() === '' ? null : Number(scoreInputs.p3),
      p4: scoreInputs.p4.trim() === '' ? null : Number(scoreInputs.p4),
    };

    setSaving(true);
    try {
      const res = await onSave(member.studentUid, {
        displayName,
        attendance,
        scores: parsedScores,
        completedSessions,
      });
      if (res.ok) {
        onClose();
      } else {
        setErrorMsg(res.error || 'Gagal menyimpan perubahan data murid.');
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
      aria-labelledby="edit-student-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] text-white px-6 py-5 flex items-center justify-between gap-3 border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h2 id="edit-student-title" className="font-display font-extrabold text-base">
                Edit Data Murid
              </h2>
              <p className="text-xs text-sky-200">
                Kelas {member.classCode} · Ubah nama, kehadiran, atau nilai
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit murid"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="edit-student-name"
              className="block text-xs font-bold text-slate-800"
            >
              Nama Murid di Rekap Kelas <span className="text-rose-600">*</span>
            </label>
            <input
              id="edit-student-name"
              type="text"
              required
              minLength={1}
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Masukkan nama lengkap murid"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-800">
              Penyesuaian Kehadiran, Nilai &amp; Ketuntasan (P1–P4)
            </p>
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-2.5 px-3">Pertemuan</th>
                    <th className="py-2.5 px-3 text-center">Hadir</th>
                    <th className="py-2.5 px-3 text-center">Nilai (0–100)</th>
                    <th className="py-2.5 px-3 text-center">Tuntas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MEETING_LABELS.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{m.label}</td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Hadir ${m.label}`}
                          checked={attendance[m.id]}
                          onChange={(e) =>
                            setAttendance((prev) => ({ ...prev, [m.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Nilai ${m.label}`}
                          value={scoreInputs[m.id]}
                          onChange={(e) => handleScoreChange(m.id, e.target.value)}
                          placeholder="-"
                          maxLength={3}
                          className="w-16 text-center px-2 py-1 rounded-lg border border-slate-300 font-bold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Tuntas ${m.label}`}
                          checked={completedSessions[m.id]}
                          onChange={(e) =>
                            setCompletedSessions((prev) => ({ ...prev, [m.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-sky-700 cursor-pointer"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {errorMsg}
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
                  <span>Simpan Data Murid</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeleteStudentModalProps {
  member: ClassMemberRecord;
  onConfirm: (studentUid: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export const DeleteStudentModal: React.FC<DeleteStudentModalProps> = ({
  member,
  onConfirm,
  onClose,
}) => {
  const [deleting, setDeleting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = async () => {
    setErrorMsg(null);
    setDeleting(true);
    try {
      const res = await onConfirm(member.studentUid);
      if (res.ok) {
        onClose();
      } else {
        setErrorMsg(res.error || 'Gagal menghapus murid dari kelas.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-student-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 id="delete-student-title" className="font-display font-extrabold text-base text-slate-900">
                Hapus Murid dari Kelas?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Anda akan menghapus <strong className="text-slate-900">{member.displayName}</strong> dari daftar murid kelas <strong className="font-mono text-sky-800">{member.classCode}</strong>. Data absensi &amp; nilai pada rekap kelas ini akan dihapus, namun murid tetap dapat bergabung ulang menggunakan Kode Kelas jika diperlukan.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={deleting}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {deleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menghapus...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Ya, Hapus Murid</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
