import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Trophy,
  Upload,
} from 'lucide-react';
import type { ProgressState } from '../types/funk';
import { ALL_LESSONS, getLessonById, PILLARS } from '../data/routines';
import { exportProgressJson, importAndMergeProgressJson } from '../utils/storage';
import { formatTimeMMSS } from '../audio/metronomeMath';

interface ProgressViewProps {
  progress: ProgressState;
  onImportProgress: (next: ProgressState) => void;
  onSelectLessonId: (lessonId: string) => void;
}

export function ProgressView({
  progress,
  onImportProgress,
  onSelectLessonId,
}: ProgressViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMsg, setImportMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const completedSet = new Set(progress.completedLessonIds);
  const masteredCount = ALL_LESSONS.filter((l) => completedSet.has(l.id)).length;
  const bestBpm = Object.values(progress.personalBests).reduce((a, b) => Math.max(a, b), 0);
  const totalMinutes = Math.round(progress.totalPracticeSec / 60);

  const handleExport = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `funkpocket-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const merged = importAndMergeProgressJson(progress, text);
      const added = merged.completedLessonIds.length - progress.completedLessonIds.length;
      onImportProgress(merged);
      setImportMsg({
        kind: 'ok',
        text: `Merged backup: ${merged.completedLessonIds.length} mastered lessons (+${Math.max(0, added)} new).`,
      });
    } catch (err) {
      setImportMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not parse backup JSON file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-lg">
          <div className="flex items-center justify-between text-xs text-[#9b8db2]">
            <span>Lessons Mastered</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {masteredCount}
            <span className="ml-1 text-base font-normal text-[#75688a]">/{ALL_LESSONS.length}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-lg">
          <div className="flex items-center justify-between text-xs text-[#9b8db2]">
            <span>Practice Time</span>
            <Clock className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {totalMinutes}
            <span className="ml-1 text-base font-normal text-[#75688a]">min</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-lg">
          <div className="flex items-center justify-between text-xs text-[#9b8db2]">
            <span>Daily Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {progress.streakDays}
            <span className="ml-1 text-base font-normal text-[#75688a]">
              {progress.streakDays === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-lg">
          <div className="flex items-center justify-between text-xs text-[#9b8db2]">
            <span>Fastest PB</span>
            <Trophy className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {bestBpm || '—'}
            {bestBpm > 0 && <span className="ml-1 text-base font-normal text-[#75688a]">BPM</span>}
          </div>
        </div>
      </div>

      {/* Per-Pillar Mastery Breakdown */}
      <section className="rounded-2xl border border-[#262033] bg-[#16131d] p-5 shadow-xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">Pillar Mastery (6 × 20 Lessons)</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d263d] bg-[#120f18] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#c5bcd6] transition hover:border-orange-500/50 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d263d] bg-[#120f18] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#c5bcd6] transition hover:border-cyan-400/50 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              Import / Merge JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
          </div>
        </div>

        {importMsg && (
          <div
            className={`mb-4 rounded-lg border px-3 py-2 font-mono text-xs ${
              importMsg.kind === 'ok'
                ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
            }`}
          >
            {importMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PILLARS.map((pillar) => {
            const lessons = ALL_LESSONS.filter((l) => l.pillar === pillar.id);
            const done = lessons.filter((l) => completedSet.has(l.id)).length;
            const pct = Math.round((done / Math.max(1, lessons.length)) * 100);
            return (
              <div key={pillar.id} className="rounded-xl border border-[#241e31] bg-[#120f18] p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">{pillar.title}</span>
                  <span className="font-mono text-xs font-bold text-[#c5bcd6] tabular-nums">
                    {done}/{lessons.length}
                  </span>
                </div>
                <p className="mb-2.5 text-[11px] text-[#8d80a3]">{pillar.description}</p>
                <div className="h-2 overflow-hidden rounded-full bg-[#221c2e]">
                  <div
                    className={`h-full rounded-full ${pillar.barClass} transition-all duration-500`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Session History */}
      <section className="rounded-2xl border border-[#262033] bg-[#16131d] p-5 shadow-xl">
        <h2 className="mb-3 text-base font-bold text-white">Recent Practice Log</h2>
        {progress.sessions.length === 0 ? (
          <p className="text-sm text-[#8d80a3]">
            Practice a single lesson and check it off as mastered to start building your history.
          </p>
        ) : (
          <div className="divide-y divide-[#231d30]">
            {progress.sessions.slice(0, 12).map((session) => {
              const lesson = getLessonById(session.lessonId);
              return (
                <div
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded bg-[#231d30] px-2 py-0.5 font-mono text-[10px] font-bold text-orange-300">
                      {session.lessonId}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectLessonId(session.lessonId)}
                      className="font-semibold text-white transition hover:text-orange-300"
                    >
                      {lesson ? lesson.title : session.lessonId}
                    </button>
                    {session.completedFull && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-300">
                        Mastered
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 font-mono text-[11px] text-[#9b8db2] tabular-nums">
                    <span>{formatTimeMMSS(session.durationSec)}</span>
                    <span className="text-cyan-200">{session.maxBpm} BPM</span>
                    <span>{session.dateIso}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
