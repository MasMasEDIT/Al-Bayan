import React, { useMemo } from 'react';
import { PertemuanId, SessionProgressRecord } from '../types';
import {
  Award,
  Crown,
  Headphones,
  MessageCircle,
  BookOpenText,
  PenTool,
  Lock,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';

export interface AchievementBadgeDef {
  id: string;
  meetingId: PertemuanId;
  meetingNumber: number;
  title: string;
  arabicTitle: string;
  subtitle: string;
  requirementText: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const MEETING_ACHIEVEMENT_BADGES: AchievementBadgeDef[] = [
  {
    id: 'badge-p1',
    meetingId: 'p1',
    meetingNumber: 1,
    title: "Mustami' Mumtaz",
    arabicTitle: 'مُسْتَمِعٌ مُمْتَازٌ',
    subtitle: "Tuntas Maharah Istima' & Mufrodat",
    requirementText: 'Selesaikan Pertemuan 1 dengan nilai > 80',
    icon: Headphones,
  },
  {
    id: 'badge-p2',
    meetingId: 'p2',
    meetingNumber: 2,
    title: 'Mutakallim Fashih',
    arabicTitle: 'مُتَكَلِّمٌ فَصِيْحٌ',
    subtitle: 'Tuntas Maharah Kalam & Hiwar',
    requirementText: 'Selesaikan Pertemuan 2 dengan nilai > 80',
    icon: MessageCircle,
  },
  {
    id: 'badge-p3',
    meetingId: 'p3',
    meetingNumber: 3,
    title: "Qari' Mutqin",
    arabicTitle: 'قَارِئٌ مُتْقِنٌ',
    subtitle: "Tuntas Maharah Qira'ah & Manasik",
    requirementText: 'Selesaikan Pertemuan 3 dengan nilai > 80',
    icon: BookOpenText,
  },
  {
    id: 'badge-p4',
    meetingId: 'p4',
    meetingNumber: 4,
    title: 'Katib Mahir',
    arabicTitle: 'كَاتِبٌ مَاهِرٌ',
    subtitle: "Tuntas Maharah Kitabah & Anwa'ul Khabar",
    requirementText: 'Selesaikan Pertemuan 4 dengan nilai > 80',
    icon: PenTool,
  },
];

export function isMeetingBadgeUnlocked(record?: SessionProgressRecord): boolean {
  if (!record) return false;
  return Boolean(record.completed && record.quizTaken && record.quizScore > 80);
}

interface AchievementsPanelProps {
  sessionProgressMap: Record<PertemuanId, SessionProgressRecord>;
  studentName?: string;
  onOpenMeeting: (meetingId: PertemuanId) => void;
}

export const AchievementsPanel: React.FC<AchievementsPanelProps> = ({
  sessionProgressMap,
  studentName,
  onOpenMeeting,
}) => {
  const badgeStates = useMemo(() => {
    return MEETING_ACHIEVEMENT_BADGES.map((badge) => {
      const record = sessionProgressMap[badge.meetingId];
      const unlocked = isMeetingBadgeUnlocked(record);
      return {
        ...badge,
        unlocked,
        score: record?.quizTaken ? record.quizScore : null,
        completed: Boolean(record?.completed),
      };
    });
  }, [sessionProgressMap]);

  const unlockedCount = badgeStates.filter((b) => b.unlocked).length;
  const masterUnlocked = unlockedCount === 4;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700">
            <Award className="w-4 h-4 text-amber-600" />
            <span>Lencana Pencapaian · Achievements</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
            Koleksi Lencana Digital {studentName ? `— ${studentName}` : 'Murid'}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Raih lencana kehormatan tiap kali menyelesaikan satu pertemuan dengan nilai evaluasi di atas 80.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5 tabular-nums">
          <Award className="w-5 h-5 text-amber-600" />
          <div>
            <p className="text-xs font-extrabold text-amber-950">
              {unlockedCount} / 4 Lencana Diraih
            </p>
            <p className="text-[11px] text-amber-800">
              {masterUnlocked ? 'Semua Maharah Tuntas Istimewa' : 'Syarat: Tuntas & Nilai > 80'}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Per-Meeting Digital Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {badgeStates.map((badge) => {
          const Icon = badge.icon;
          return (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                badge.unlocked
                  ? 'bg-gradient-to-br from-amber-50 via-white to-amber-50/70 border-amber-400 shadow-sm'
                  : 'bg-slate-50/70 border-slate-200/90 text-slate-500'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  {/* Medallion */}
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform ${
                      badge.unlocked
                        ? 'bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20'
                        : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>

                  {badge.unlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Diraih</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Terkunci</span>
                    </span>
                  )}
                </div>

                <div>
                  <p
                    className={`font-arabic text-base font-bold leading-snug ${
                      badge.unlocked ? 'text-amber-800' : 'text-slate-400'
                    }`}
                  >
                    {badge.arabicTitle}
                  </p>
                  <h4
                    className={`font-display font-extrabold text-sm mt-0.5 ${
                      badge.unlocked ? 'text-slate-950' : 'text-slate-600'
                    }`}
                  >
                    {badge.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">{badge.subtitle}</p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs tabular-nums">
                {badge.unlocked ? (
                  <>
                    <span className="font-bold text-amber-900">Nilai: {badge.score}/100</span>
                    <span className="font-semibold text-sky-800">Pertemuan {badge.meetingNumber}</span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenMeeting(badge.meetingId)}
                    className="w-full flex items-center justify-between text-xs font-bold text-sky-700 hover:text-sky-900 cursor-pointer"
                  >
                    <span>
                      {badge.score !== null
                        ? `Nilai ${badge.score} (Target > 80)`
                        : `Raih di Pertemuan ${badge.meetingNumber}`}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Grand Master Trophy Strip */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          masterUnlocked
            ? 'bg-gradient-to-r from-[#07172b] via-[#0b2b4d] to-[#07172b] border-amber-400 text-white'
            : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              masterUnlocked
                ? 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/25'
                : 'bg-slate-200 text-slate-400'
            }`}
          >
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-sm">
                Lencana Utama: Safir Al-Bayan
              </span>
              <span
                className={`font-arabic text-base font-bold ${
                  masterUnlocked ? 'text-amber-300' : 'text-slate-400'
                }`}
              >
                سَفِيْرُ الْبَيَانِ
              </span>
            </div>
            <p className={`text-xs ${masterUnlocked ? 'text-sky-200' : 'text-slate-500'}`}>
              {masterUnlocked
                ? 'Luar biasa! Anda telah menuntaskan seluruh 4 pertemuan dengan nilai di atas 80.'
                : 'Kumpulkan keempat lencana Pertemuan 1–4 (nilai > 80) untuk membuka lencana utama ini.'}
            </p>
          </div>
        </div>

        <span
          className={`text-xs font-extrabold tabular-nums shrink-0 ${
            masterUnlocked ? 'text-amber-300' : 'text-slate-500'
          }`}
        >
          {masterUnlocked ? 'Terbuka' : `${unlockedCount}/4 Syarat`}
        </span>
      </div>
    </div>
  );
};
