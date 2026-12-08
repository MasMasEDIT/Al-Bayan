import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth, normalizeExternalImageUrl } from '../context/AuthContext';
import { FeedbackMeetingScope, MeetDocRecord } from '../types';
import {
  Video,
  ImagePlus,
  ExternalLink,
  Trash2,
  Loader2,
  Calendar,
  FileVideo,
  Link2,
  X,
  ZoomIn,
  AlertCircle,
  Plus,
  CheckCircle2,
} from 'lucide-react';

interface GMeetDocsSectionProps {
  classCode: string;
  classNameLabel?: string;
  canManage?: boolean;
  subtitle?: string;
}

const MEETING_LABELS: Record<FeedbackMeetingScope, string> = {
  p1: "Pertemuan 1 · Istima'",
  p2: 'Pertemuan 2 · Kalam',
  p3: "Pertemuan 3 · Qira'ah",
  p4: 'Pertemuan 4 · Kitabah',
  general: 'Umum · Perkuliahan',
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIndoDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDriveImageCandidates(src: string): string[] {
  if (!src) return [];
  const thumbMatch = src.match(/drive\.google\.com\/thumbnail\?id=([a-zA-Z0-9_-]+)/);
  if (thumbMatch?.[1]) {
    const fileId = thumbMatch[1];
    return [src, `https://lh3.googleusercontent.com/d/${fileId}=w1200`];
  }
  return [src];
}

const DocCardImage: React.FC<{
  src: string;
  title: string;
  onZoom: () => void;
}> = ({ src, title, onZoom }) => {
  const candidates = useMemo(() => getDriveImageCandidates(src), [src]);
  const [candidateIdx, setCandidateIdx] = useState<number>(0);
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setCandidateIdx(0);
    setFailed(false);
  }, [src]);

  const activeSrc = candidates[candidateIdx] || '';

  if (!activeSrc || failed) {
    return (
      <div className="aspect-video w-full rounded-xl bg-gradient-to-br from-[#071a2e] via-[#0b2b4d] to-[#123d66] flex flex-col items-center justify-center p-4 text-center text-white border border-slate-200">
        <Video className="w-7 h-7 text-amber-300 mb-1.5" />
        <p className="text-xs font-bold line-clamp-2 max-w-[240px]">{title}</p>
        {src && failed && (
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Buka Lampiran Foto</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onZoom}
      className="group relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-pointer block text-left"
      title="Klik untuk memperbesar screenshot Google Meet"
    >
      <img
        src={activeSrc}
        alt={`Dokumentasi Google Meet: ${title}`}
        referrerPolicy="no-referrer"
        onError={() => {
          if (candidateIdx + 1 < candidates.length) {
            setCandidateIdx((prev) => prev + 1);
          } else {
            setFailed(true);
          }
        }}
        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-2.5">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/85 text-white text-[11px] font-semibold">
          <ZoomIn className="w-3.5 h-3.5" />
          <span>Perbesar</span>
        </span>
      </div>
    </button>
  );
};

export const GMeetDocsSection: React.FC<GMeetDocsSectionProps> = ({
  classCode,
  classNameLabel,
  canManage = false,
  subtitle,
}) => {
  const { meetDocs, meetDocsNotice, uploadMeetDoc, deleteMeetDoc } = useAuth();

  const [filterMeeting, setFilterMeeting] = useState<'all' | FeedbackMeetingScope>('all');
  const [showUploadForm, setShowUploadForm] = useState<boolean>(canManage && meetDocs.length === 0);
  const [photoSourceMode, setPhotoSourceMode] = useState<'drive' | 'storage'>('drive');
  const [meetingId, setMeetingId] = useState<FeedbackMeetingScope>('p1');
  const [meetingDate, setMeetingDate] = useState<string>(getTodayIsoDate());
  const [title, setTitle] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string>('');
  const [externalPhotoUrl, setExternalPhotoUrl] = useState<string>('');
  const [recordingUrl, setRecordingUrl] = useState<string>('');
  const [meetLink, setMeetLink] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formBanner, setFormBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [lightboxDoc, setLightboxDoc] = useState<MeetDocRecord | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (canManage && meetDocs.length === 0) {
      setShowUploadForm(true);
    }
  }, [canManage, meetDocs.length]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

  const filteredDocs = useMemo(() => {
    if (filterMeeting === 'all') return meetDocs;
    return meetDocs.filter((d) => d.meetingId === filterMeeting);
  }, [meetDocs, filterMeeting]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl('');
    }
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setFormBanner({
        type: 'err',
        text: 'Pilih file gambar screenshot (JPG, PNG, atau WebP).',
      });
      setSelectedFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormBanner({
        type: 'err',
        text: 'Ukuran file terlalu besar (maksimal 10 MB sebelum kompresi).',
      });
      setSelectedFile(null);
      return;
    }
    setFormBanner(null);
    setSelectedFile(file);
    setFilePreviewUrl(URL.createObjectURL(file));
  };

  const clearSelectedFile = () => {
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setFilePreviewUrl('');
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBanner(null);
    setSubmitting(true);
    try {
      const res = await uploadMeetDoc({
        classCode,
        meetingId,
        meetingDate,
        title,
        summary,
        imageFile: photoSourceMode === 'storage' ? selectedFile : null,
        externalPhotoUrl,
        recordingUrl,
        meetLink,
      });
      if (res.ok) {
        setTitle('');
        setSummary('');
        setExternalPhotoUrl('');
        setRecordingUrl('');
        setMeetLink('');
        clearSelectedFile();
        setFormBanner({
          type: 'ok',
          text: 'Dokumentasi Google Meet berhasil disimpan dan kini langsung tampil untuk Guru, Observer, dan Siswa.',
        });
      } else {
        setFormBanner({
          type: 'err',
          text: res.error || 'Gagal menyimpan dokumentasi Google Meet.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (docItem: MeetDocRecord) => {
    setFormBanner(null);
    setDeletingDocId(docItem.docId);
    try {
      const res = await deleteMeetDoc(docItem.classCode, docItem.docId, docItem.storagePath);
      if (res.ok) {
        setFormBanner({
          type: 'ok',
          text: `Dokumentasi "${docItem.title}" telah dihapus.`,
        });
      } else {
        setFormBanner({
          type: 'err',
          text: res.error || 'Gagal menghapus dokumentasi.',
        });
      }
    } finally {
      setDeletingDocId(null);
    }
  };

  const previewUrlFromExternal = externalPhotoUrl.trim()
    ? normalizeExternalImageUrl(externalPhotoUrl)
    : '';
  const activeDraftPreview = filePreviewUrl || (previewUrlFromExternal.startsWith('https://') ? previewUrlFromExternal : '');

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-5 print:hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Video className="w-5 h-5 text-sky-700" />
            <span>
              Dokumentasi Google Meet ({meetDocs.length})
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {subtitle ||
              `Arsip foto screenshot, rekaman, dan catatan pelaksanaan Google Meet kelas ${classNameLabel ? `${classNameLabel} (${classCode})` : classCode}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'p1', label: 'P1' },
                { id: 'p2', label: 'P2' },
                { id: 'p3', label: 'P3' },
                { id: 'p4', label: 'P4' },
                { id: 'general', label: 'Umum' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMeeting(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterMeeting === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showUploadForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showUploadForm ? 'Tutup Form Upload' : 'Unggah Dokumentasi GMeet'}</span>
            </button>
          )}
        </div>
      </div>

      {(meetDocsNotice || formBanner) && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
            formBanner?.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : formBanner?.type === 'err'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2 flex-1 min-w-[220px]">
            {formBanner?.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{formBanner?.text || meetDocsNotice}</span>
          </div>

          {formBanner?.type === 'err' && photoSourceMode === 'storage' && (
            <button
              type="button"
              onClick={() => {
                clearSelectedFile();
                setPhotoSourceMode('drive');
                setFormBanner(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Pindah ke Link Google Drive
            </button>
          )}
        </div>
      )}

      {canManage && showUploadForm && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Tambah Dokumentasi Sesi Google Meet
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Kelas {classCode} · Tersinkron ke Guru, Observer &amp; Siswa
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Sesi Pertemuan *
              </label>
              <select
                value={meetingId}
                onChange={(e) => setMeetingId(e.target.value as FeedbackMeetingScope)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="p1">Pertemuan 1 · Maharah Istima&apos;</option>
                <option value="p2">Pertemuan 2 · Maharah Kalam</option>
                <option value="p3">Pertemuan 3 · Maharah Qira&apos;ah</option>
                <option value="p4">Pertemuan 4 · Maharah Kitabah</option>
                <option value="general">Umum / Diskusi Perkuliahan</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal GMeet *
              </label>
              <input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Judul Dokumentasi *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Sesi Google Meet Pertemuan 1 — Istima' Bab Haji"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6 space-y-3">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold text-slate-700">
                    Sumber Foto Screenshot GMeet
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/80 border border-slate-300/60">
                    <button
                      type="button"
                      onClick={() => {
                        clearSelectedFile();
                        setPhotoSourceMode('drive');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                        photoSourceMode === 'drive'
                          ? 'bg-white text-sky-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Link Google Drive (Gratis)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoSourceMode('storage')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                        photoSourceMode === 'storage'
                          ? 'bg-white text-sky-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Upload File (Firebase Storage)
                    </button>
                  </div>
                </div>

                {photoSourceMode === 'drive' ? (
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Link Foto Screenshot (Google Drive / URL Gambar)
                    </label>
                    <input
                      type="url"
                      value={externalPhotoUrl}
                      onChange={(e) => setExternalPhotoUrl(e.target.value)}
                      maxLength={600}
                      placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Langsung tersimpan di Firestore tanpa perlu mengaktifkan Firebase Storage/paket Blaze. Unggah foto ke Google Drive, set akses ke{' '}
                      <strong className="text-slate-700">&quot;Siapa saja yang memiliki link&quot;</strong>, lalu tempel link filenya di sini.
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Upload File Foto Langsung (JPG / PNG / WebP)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                        id="gmeet-photo-upload-input"
                      />
                      <label
                        htmlFor="gmeet-photo-upload-input"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ImagePlus className="w-4 h-4 text-sky-700" />
                        <span>{selectedFile ? 'Ganti File Foto' : 'Pilih Screenshot GMeet'}</span>
                      </label>

                      {selectedFile && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-700 min-w-0">
                          <span className="truncate max-w-[190px] font-medium">
                            {selectedFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={clearSelectedFile}
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Hapus file pilihan"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Memerlukan layanan <strong>Firebase Storage</strong> aktif dan aturan <code className="text-slate-700">storage.rules</code> terpasang di Firebase Console. Jika belum aktif, gunakan tab <strong>Link Google Drive (Gratis)</strong>.
                    </p>
                  </div>
                )}
              </div>

              {activeDraftPreview && (
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-slate-600">Pratinjau Foto:</p>
                  <div className="aspect-video max-w-xs overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <img
                      src={activeDraftPreview}
                      alt="Pratinjau screenshot Google Meet"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Link Rekaman (Drive / YouTube)
                  </label>
                  <input
                    type="url"
                    value={recordingUrl}
                    onChange={(e) => setRecordingUrl(e.target.value)}
                    maxLength={500}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Link Ruang Google Meet
                  </label>
                  <input
                    type="url"
                    value={meetLink}
                    onChange={(e) => setMeetLink(e.target.value)}
                    maxLength={300}
                    placeholder="https://meet.google.com/xxx-yyyy-zzz"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ringkasan / Catatan Pelaksanaan
                </label>
                <textarea
                  rows={4}
                  maxLength={1500}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Tuliskan jumlah peserta hadir di Google Meet, aktivitas utama, atau catatan singkat pembelajaran..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:border-sky-600 focus:outline-none resize-y"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mengunggah...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Simpan Dokumentasi GMeet</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {filteredDocs.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center space-y-2">
          <Video className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            {meetDocs.length === 0
              ? 'Belum ada dokumentasi Google Meet untuk kelas ini'
              : 'Belum ada dokumentasi untuk filter pertemuan yang dipilih'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {canManage
              ? 'Klik "Unggah Dokumentasi GMeet" di atas untuk menambahkan screenshot pertemuan, tanggal pelaksanaan, dan link rekaman.'
              : 'Dokumentasi sesi Google Meet akan otomatis tampil di sini setelah diunggah oleh guru pengajar.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((docItem) => (
            <article
              key={docItem.docId}
              className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-3">
                <DocCardImage
                  src={docItem.photoUrl}
                  title={docItem.title}
                  onZoom={() => setLightboxDoc(docItem)}
                />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                    <span className="text-sky-800 font-bold">
                      {MEETING_LABELS[docItem.meetingId] || 'Pertemuan'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatIndoDate(docItem.meetingDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[140px]">{docItem.authorName}</span>
                  </div>

                  <h3 className="font-display font-extrabold text-sm text-slate-900 leading-snug">
                    {docItem.title}
                  </h3>

                  {docItem.summary && (
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                      {docItem.summary}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {docItem.recordingUrl && (
                    <a
                      href={docItem.recordingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-bold whitespace-nowrap shrink-0"
                    >
                      <FileVideo className="w-3.5 h-3.5" />
                      <span>Buka Rekaman</span>
                    </a>
                  )}
                  {docItem.meetLink && (
                    <a
                      href={docItem.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold whitespace-nowrap shrink-0"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Link Meet</span>
                    </a>
                  )}
                </div>

                {canManage && (
                  <button
                    type="button"
                    disabled={deletingDocId === docItem.docId}
                    onClick={() => handleDelete(docItem)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                    title="Hapus dokumentasi Google Meet ini"
                  >
                    {deletingDocId === docItem.docId ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal for Fullscreen GMeet Screenshot Inspection */}
      {lightboxDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxDoc(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-sky-800 tabular-nums">
                  {MEETING_LABELS[lightboxDoc.meetingId]} · {formatIndoDate(lightboxDoc.meetingDate)}
                </p>
                <h3 className="font-display font-extrabold text-sm sm:text-base text-slate-900 truncate">
                  {lightboxDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxDoc(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
                aria-label="Tutup pratinjau"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-auto">
              <img
                src={getDriveImageCandidates(lightboxDoc.photoUrl)[0] || lightboxDoc.photoUrl}
                alt={lightboxDoc.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const candidates = getDriveImageCandidates(lightboxDoc.photoUrl);
                  if (candidates[1] && e.currentTarget.src !== candidates[1]) {
                    e.currentTarget.src = candidates[1];
                  }
                }}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            {(lightboxDoc.summary || lightboxDoc.recordingUrl || lightboxDoc.meetLink) && (
              <div className="p-5 space-y-3 bg-white border-t border-slate-200">
                {lightboxDoc.summary && (
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {lightboxDoc.summary}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {lightboxDoc.recordingUrl && (
                    <a
                      href={lightboxDoc.recordingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold"
                    >
                      <FileVideo className="w-4 h-4" />
                      <span>Buka Rekaman Google Meet</span>
                    </a>
                  )}
                  {lightboxDoc.meetLink && (
                    <a
                      href={lightboxDoc.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>Buka Tautan Google Meet</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
