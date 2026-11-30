import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ClassMemberRecord, PertemuanId } from '../types';
import { MEETINGS_CURRICULUM } from '../data/meetingsData';

interface ClassPerformanceSummaryProps {
  members: ClassMemberRecord[];
  className?: string;
  classCode?: string;
}

interface ChartDatum {
  id: PertemuanId;
  shortLabel: string;
  fullTitle: string;
  avgScore: number;
  scoredCount: number;
  attendedCount: number;
  totalMembers: number;
}

const SHORT_TITLES: Record<PertemuanId, string> = {
  p1: "P1 · Istima'",
  p2: 'P2 · Kalam',
  p3: "P3 · Qira'ah",
  p4: 'P4 · Kitabah',
};

const CustomBarTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl bg-[#07172b] text-white px-4 py-3 shadow-xl border border-amber-400/30 text-xs space-y-1.5">
      <p className="font-display font-bold text-amber-300">{item.fullTitle}</p>
      <div className="space-y-0.5 tabular-nums">
        <p>
          Rata-rata Nilai:{' '}
          <strong className="text-white">{item.avgScore} / 100</strong>
        </p>
        <p className="text-sky-200">
          Sudah Evaluasi: {item.scoredCount} dari {item.totalMembers} murid
        </p>
        <p className="text-emerald-300">
          Kehadiran: {item.attendedCount} dari {item.totalMembers} murid
        </p>
      </div>
    </div>
  );
};

export const ClassPerformanceSummary: React.FC<ClassPerformanceSummaryProps> = ({
  members,
  className,
  classCode,
}) => {
  const chartData = useMemo<ChartDatum[]>(() => {
    const totalMembers = members.length;
    return MEETINGS_CURRICULUM.map((m) => {
      const scores = members
        .map((mem) => mem.scores?.[m.id])
        .filter((v): v is number => typeof v === 'number');
      const attendedCount = members.filter((mem) => mem.attendance?.[m.id]).length;
      const avgScore =
        scores.length > 0
          ? Math.round(scores.reduce((sum, val) => sum + val, 0) / scores.length)
          : 0;

      return {
        id: m.id,
        shortLabel: SHORT_TITLES[m.id],
        fullTitle: `Pertemuan ${m.meetingNumber} — ${m.maharahLabel}`,
        avgScore,
        scoredCount: scores.length,
        attendedCount,
        totalMembers,
      };
    });
  }, [members]);

  const highestAvg = useMemo(
    () => Math.max(0, ...chartData.map((d) => d.avgScore)),
    [chartData]
  );

  const hasAnyScore = chartData.some((d) => d.scoredCount > 0);

  return (
    <div className="rounded-2xl bg-slate-50/70 border border-slate-200 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-700" />
            <span>
              Perbandingan Rata-Rata Nilai Kelas (Pertemuan 1–4)
              {className ? ` · ${className}` : ''}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Grafik membandingkan rata-rata skor evaluasi tiap Maharah secara langsung
            {classCode ? ` untuk kelas ${classCode}.` : '.'}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
            <span>Tertinggi</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-700 inline-block" />
            <span>Rata-rata Pertemuan</span>
          </span>
        </div>
      </div>

      {/* Recharts Bar Chart */}
      <div className="h-64 w-full bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 12, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="shortLabel"
              tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: '#64748b', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<CustomBarTooltip />}
              cursor={{ fill: 'rgba(14, 116, 144, 0.06)' }}
            />
            <Bar dataKey="avgScore" radius={[8, 8, 0, 0]} maxBarSize={56}>
              {chartData.map((entry) => {
                const isHighest = highestAvg > 0 && entry.avgScore === highestAvg;
                return (
                  <Cell
                    key={entry.id}
                    fill={
                      entry.scoredCount === 0
                        ? '#cbd5e1'
                        : isHighest
                        ? '#d97706'
                        : '#0369a1'
                    }
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Compact Numeric Breakdown Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        {chartData.map((d) => (
          <div
            key={d.id}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between text-xs"
          >
            <span className="font-semibold text-slate-600">{d.shortLabel}</span>
            <span className="font-extrabold text-slate-900">
              {d.scoredCount > 0 ? `${d.avgScore}` : '-'}
            </span>
          </div>
        ))}
      </div>

      {!hasAnyScore && (
        <p className="text-xs text-slate-500">
          {members.length === 0
            ? 'Grafik akan terisi otomatis setelah murid bergabung menggunakan Kode Kelas dan menyelesaikan evaluasi Pertemuan 1–4.'
            : 'Belum ada murid yang menyelesaikan kuis evaluasi di kelas ini—batang grafik akan naik otomatis begitu nilai tersimpan.'}
        </p>
      )}
    </div>
  );
};
