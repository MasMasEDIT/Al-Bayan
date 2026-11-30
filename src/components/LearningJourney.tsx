import React, { useMemo } from 'react';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';
import { PertemuanId, SessionProgressRecord } from '../types';
import { CheckCircle2, Compass, ArrowRight } from 'lucide-react';

interface LearningJourneyProps {
  sessionProgressMap: Record<PertemuanId, SessionProgressRecord>;
  onOpenMeeting: (meetingId: PertemuanId) => void;
}

export const LearningJourney: React.FC<LearningJourneyProps> = ({
  sessionProgressMap,
  onOpenMeeting,
}) => {
  const journeyItems = useMemo(() => {
    return MEETINGS_CURRICULUM.map((m) => {
      const p = sessionProgressMap[m.id];
      const stepsDone = p?.completedSteps?.length || 0;
      const isTuntas = Boolean(p?.completed);
      const percent = isTuntas ? 100 : Math.round((stepsDone / 4) * 100);
      return {
        meeting: m,
        stepsDone: isTuntas ? 4 : stepsDone,
        isTuntas,
        percent,
        attended: Boolean(p?.attended),
        quizScore: p?.quizTaken ? p.quizScore : null,
      };
    });
  }, [sessionProgressMap]);

  const overallPercent = useMemo(() => {
    const sum = journeyItems.reduce((acc, item) => acc + item.percent, 0);
    return Math.round(sum / journeyItems.length);
  }, [journeyItems]);

  const completedMeetingsCount = journeyItems.filter((item) => item.isTuntas || item.percent === 100).length;
  const totalStepsDone = journeyItems.reduce((acc, item) => acc + item.stepsDone, 0);

  const nextTargetMeeting =
    journeyItems.find((item) => !item.isTuntas && item.percent < 100)?.meeting ||
    MEETINGS_CURRICULUM[0];

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Top Header & Overall Progress Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-800">
            <Compass className="w-4 h-4 text-amber-600" />
            <span>Learning Journey · 4 Pertemuan</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
            Progres Materi الحَجُّ وَالْعُمْرَةُ Anda
          </h3>
          <p className="text-xs text-slate-600 tabular-nums">
            <strong className="text-slate-900">{completedMeetingsCount} dari 4 pertemuan</strong> tuntas ·{' '}
            <strong className="text-slate-900">{totalStepsDone} / 16 langkah</strong> diselesaikan
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right tabular-nums">
            <span className="font-display text-2xl sm:text-3xl font-extrabold text-sky-800">
              {overallPercent}%
            </span>
            <p className="text-[11px] font-semibold text-slate-500">Total Selesai</p>
          </div>

          <button
            type="button"
            onClick={() => onOpenMeeting(nextTargetMeeting.id)}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              {overallPercent === 100
                ? 'Tinjau Materi'
                : `Lanjut P${nextTargetMeeting.meetingNumber}`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Master Overall Progress Bar */}
      <div className="space-y-1.5">
        <div
          className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80"
          role="progressbar"
          aria-valuenow={overallPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase penyelesaian seluruh materi 4 pertemuan"
        >
          <div
            className="h-full bg-gradient-to-r from-sky-700 via-sky-500 to-amber-500 rounded-full transition-all duration-500"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      {/* 4-Meeting Stepper & Individual Progress Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        {journeyItems.map((item) => {
          const isDone = item.isTuntas || item.percent === 100;
          const isInProgress = !isDone && item.percent > 0;
          return (
            <button
              key={item.meeting.id}
              type="button"
              onClick={() => onOpenMeeting(item.meeting.id)}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                isDone
                  ? 'bg-emerald-50/50 border-emerald-300 hover:border-emerald-500'
                  : isInProgress
                  ? 'bg-sky-50/50 border-sky-300 hover:border-sky-500'
                  : 'bg-slate-50/70 border-slate-200 hover:border-sky-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isInProgress
                        ? 'bg-sky-700 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : item.meeting.meetingNumber}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    Pertemuan {item.meeting.meetingNumber}
                  </span>
                </div>

                <span
                  className={`text-xs font-extrabold tabular-nums ${
                    isDone
                      ? 'text-emerald-700'
                      : isInProgress
                      ? 'text-sky-800'
                      : 'text-slate-500'
                  }`}
                >
                  {item.percent}%
                </span>
              </div>

              <p className="text-xs font-semibold text-slate-700 line-clamp-1">
                {item.meeting.maharahLabel}
              </p>

              {/* Individual Meeting Progress Bar */}
              <div
                className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden"
                role="progressbar"
                aria-valuenow={item.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progres Pertemuan ${item.meeting.meetingNumber}`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isDone ? 'bg-emerald-600' : 'bg-sky-600'
                  }`}
                  style={{ width: `${item.percent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>{item.stepsDone}/4 langkah</span>
                <span>{item.quizScore !== null ? `Nilai ${item.quizScore}` : item.attended ? 'Hadir' : 'Terbuka'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
