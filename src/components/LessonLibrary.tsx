import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Heart,
  Play,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { FunkLesson, PillarId, ProgressState } from '../types/funk';
import {
  ALL_LESSONS,
  ALL_MODULES,
  PILLAR_MAP,
  PILLARS,
  pickNextLesson,
} from '../data/routines';
import { formatTimeMMSS } from '../audio/metronomeMath';

interface LessonLibraryProps {
  progress: ProgressState;
  onSelectLesson: (lesson: FunkLesson) => void;
  onToggleCompleted: (lessonId: string) => void;
  onToggleFavorite: (lessonId: string) => void;
}

type StatusFilter = 'all' | 'todo' | 'mastered' | 'saved';

export function LessonLibrary({
  progress,
  onSelectLesson,
  onToggleCompleted,
  onToggleFavorite,
}: LessonLibraryProps) {
  const [selectedPillar, setSelectedPillar] = useState<PillarId | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const completedSet = useMemo(
    () => new Set(progress.completedLessonIds),
    [progress.completedLessonIds]
  );
  const favoriteSet = useMemo(
    () => new Set(progress.favoriteLessonIds),
    [progress.favoriteLessonIds]
  );
  const nextLesson = useMemo(() => pickNextLesson(progress), [progress]);
  const nextPillar = PILLAR_MAP[nextLesson.pillar];

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_LESSONS.filter((lesson) => {
      if (selectedPillar !== 'all' && lesson.pillar !== selectedPillar) return false;
      if (selectedDifficulty !== 'all' && lesson.difficulty !== selectedDifficulty) return false;
      if (statusFilter === 'todo' && completedSet.has(lesson.id)) return false;
      if (statusFilter === 'mastered' && !completedSet.has(lesson.id)) return false;
      if (statusFilter === 'saved' && !favoriteSet.has(lesson.id)) return false;
      if (q) {
        const hay = `${lesson.id} ${lesson.title} ${lesson.moduleId} ${lesson.moduleTitle} ${lesson.focusTag} ${lesson.keyCenter} ${lesson.chordSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedPillar, selectedDifficulty, statusFilter, search, completedSet, favoriteSet]);

  // Group filtered lessons cleanly under their parent module series headers
  const groupedModules = useMemo(() => {
    const map = new Map<string, FunkLesson[]>();
    for (const lesson of filteredLessons) {
      const list = map.get(lesson.moduleId);
      if (list) list.push(lesson);
      else map.set(lesson.moduleId, [lesson]);
    }
    return ALL_MODULES.filter((mod) => map.has(mod.id)).map((mod) => {
      const allModuleLessons = ALL_LESSONS.filter((l) => l.moduleId === mod.id);
      const moduleDone = allModuleLessons.filter((l) => completedSet.has(l.id)).length;
      return {
        module: mod,
        lessons: map.get(mod.id) ?? [],
        moduleDone,
        moduleTotal: allModuleLessons.length,
      };
    });
  }, [filteredLessons, completedSet]);

  const totalMastered = ALL_LESSONS.filter((l) => completedSet.has(l.id)).length;
  const overallPct = Math.round((totalMastered / ALL_LESSONS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Next Lesson to Master Hero Card */}
      <section className="relative overflow-hidden rounded-2xl border border-orange-500/30 bg-gradient-to-br from-[#23192b] via-[#191422] to-[#120f18] p-5 shadow-2xl sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-orange-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-orange-200">
                <Sparkles className="h-3 w-3" />
                Next Lesson to Master
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${nextPillar.badgeClass}`}>
                {nextPillar.shortLabel}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#9c8fb2]">
                Lesson #{nextLesson.lessonNumber} of {ALL_LESSONS.length} · {nextLesson.moduleId} ({nextLesson.partNumber}/4)
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {nextLesson.title}
            </h2>
            <p className="max-w-2xl text-sm text-[#c3b8d6]">
              {nextLesson.moduleTitle} — {nextLesson.focusTag}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-[#a99cbc]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-orange-400" />
                ~{formatTimeMMSS(nextLesson.recommendedDurationSec)} focused drill
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                {nextLesson.targetBpm} BPM
              </span>
              <span className="rounded-md border border-[#302742] bg-[#14111b] px-2 py-0.5 text-cyan-200">
                {nextLesson.chordSummary}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[126px] rounded-xl border border-[#2f2740] bg-[#120f18]/85 px-4 py-2.5 text-center">
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {totalMastered}/{ALL_LESSONS.length}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#8d80a3]">
                {overallPct}% Mastered
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#241e31]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectLesson(nextLesson)}
              className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 px-6 py-3 text-sm font-bold text-[#0e0c12] shadow-[0_0_26px_rgba(249,115,22,0.35)] transition hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-current" />
              Practice Lesson
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="space-y-3">
        {/* Pillar Tabs with done/total counts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPillar('all')}
            className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition ${
              selectedPillar === 'all'
                ? 'border-orange-500/60 bg-orange-500/20 text-orange-200'
                : 'border-[#262033] bg-[#16131d] text-[#9b8db2] hover:border-[#3a304d] hover:text-white'
            }`}
          >
            All ({totalMastered}/{ALL_LESSONS.length})
          </button>
          {PILLARS.map((pillar) => {
            const pLessons = ALL_LESSONS.filter((l) => l.pillar === pillar.id);
            const pDone = pLessons.filter((l) => completedSet.has(l.id)).length;
            const active = selectedPillar === pillar.id;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => setSelectedPillar(pillar.id)}
                className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                  active
                    ? pillar.badgeClass
                    : 'border-[#262033] bg-[#16131d] text-[#9b8db2] hover:border-[#3a304d] hover:text-white'
                }`}
              >
                {pillar.shortLabel} ({pDone}/{pLessons.length})
              </button>
            );
          })}
        </div>

        {/* Search + Status + Difficulty */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#786b8f]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search single lessons, chords, focus tags..."
              className="w-full rounded-xl border border-[#262033] bg-[#14111b] py-2 pr-3 pl-9 text-xs text-white placeholder-[#6f6282] outline-none transition focus:border-orange-500/55"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-[#262033] bg-[#14111b] p-0.5">
              {([
                { id: 'all', label: 'All' },
                { id: 'todo', label: 'To Master' },
                { id: 'mastered', label: 'Mastered' },
                { id: 'saved', label: 'Saved' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    statusFilter === item.id
                      ? item.id === 'mastered'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : item.id === 'saved'
                        ? 'bg-rose-500/20 text-rose-200'
                        : 'bg-[#2a2338] text-white'
                      : 'text-[#84779a] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-[#262033] bg-[#14111b] p-0.5">
              {(['all', 1, 2, 3, 4] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-semibold transition ${
                    selectedDifficulty === diff
                      ? 'bg-[#2a2338] text-amber-300'
                      : 'text-[#84779a] hover:text-white'
                  }`}
                >
                  {diff === 'all' ? 'All ★' : `${diff}★`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Grouped Single-Lesson Checklist */}
      {groupedModules.length === 0 ? (
        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-10 text-center">
          <p className="text-sm text-[#a698bd]">No lessons match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedPillar('all');
              setSelectedDifficulty('all');
              setStatusFilter('all');
              setSearch('');
            }}
            className="mt-3 rounded-lg border border-orange-500/45 bg-orange-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedModules.map(({ module, lessons, moduleDone, moduleTotal }) => {
            const pillar = PILLAR_MAP[module.pillar];
            const modPct = Math.round((moduleDone / Math.max(1, moduleTotal)) * 100);
            const allDone = moduleDone === moduleTotal;

            return (
              <section
                key={module.id}
                className="overflow-hidden rounded-2xl border border-[#262033] bg-[#16131d] shadow-lg"
              >
                {/* Module Series Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#231d30] bg-[#1a1624] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#251f33] px-2 py-0.5 font-mono text-[10px] font-bold text-[#e6dff2]">
                      {module.id}
                    </span>
                    <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${pillar.badgeClass}`}>
                      {pillar.shortLabel}
                    </span>
                    <h3 className="text-sm font-bold text-white">{module.title}</h3>
                    <span className="rounded border border-[#2d263d] bg-[#120f18] px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                      {module.chordSummary}
                    </span>
                    {module.swingDefault ? (
                      <span className="rounded border border-purple-400/35 bg-purple-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-purple-200">
                        SWING
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#241e31]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          allDone ? 'bg-emerald-400' : pillar.barClass
                        }`}
                        style={{ width: `${modPct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[10px] font-bold tabular-nums ${
                        allDone ? 'text-emerald-300' : 'text-[#9b8db2]'
                      }`}
                    >
                      {moduleDone}/{moduleTotal} mastered
                    </span>
                  </div>
                </div>

                {/* Single-Lesson Rows */}
                <div className="divide-y divide-[#211b2c]">
                  {lessons.map((lesson) => {
                    const isCompleted = completedSet.has(lesson.id);
                    const isFav = favoriteSet.has(lesson.id);
                    const pb = progress.personalBests[lesson.id];

                    return (
                      <div
                        key={lesson.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#1c1726] ${
                          isCompleted ? 'bg-emerald-500/[0.03]' : ''
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {/* Direct Mastery Checkbox */}
                          <button
                            type="button"
                            onClick={() => onToggleCompleted(lesson.id)}
                            aria-label={
                              isCompleted
                                ? `Unmark ${lesson.title} as mastered`
                                : `Mark ${lesson.title} as mastered`
                            }
                            title={isCompleted ? 'Mastered — click to uncheck' : 'Check off as mastered'}
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                              isCompleted
                                ? 'border-emerald-400 bg-emerald-500 text-[#0e0c12] shadow-[0_0_10px_rgba(52,211,153,0.45)]'
                                : 'border-[#43395a] bg-[#110e17] text-transparent hover:border-emerald-400/70'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </button>

                          <span className="w-8 shrink-0 font-mono text-[11px] font-bold text-[#786b8f] tabular-nums">
                            #{String(lesson.lessonNumber).padStart(2, '0')}
                          </span>

                          <button
                            type="button"
                            onClick={() => onSelectLesson(lesson)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`truncate text-sm font-semibold transition ${
                                  isCompleted
                                    ? 'text-emerald-100/85'
                                    : 'text-white hover:text-orange-200'
                                }`}
                              >
                                {lesson.title}
                              </span>
                              <span className="rounded bg-[#221c2e] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#a99cbc]">
                                {lesson.focusTag}
                              </span>
                            </div>
                          </button>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden font-mono text-[10px] text-amber-400 tracking-tighter sm:inline">
                            {'★'.repeat(lesson.difficulty)}
                            <span className="text-[#352d46]">{'★'.repeat(4 - lesson.difficulty)}</span>
                          </span>

                          <span className="w-16 text-right font-mono text-[11px] font-semibold text-[#c5bcd6] tabular-nums">
                            {lesson.targetBpm} BPM
                          </span>

                          {pb ? (
                            <span className="hidden items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 md:inline-flex">
                              <Trophy className="h-2.5 w-2.5" />
                              {pb}
                            </span>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => onToggleFavorite(lesson.id)}
                            className="rounded-md p-1 text-[#786b8f] transition hover:text-rose-400"
                            title={isFav ? 'Remove from saved' : 'Save lesson'}
                          >
                            <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectLesson(lesson)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/12 px-2.5 py-1.5 font-mono text-[10px] font-bold text-orange-200 transition hover:bg-orange-500 hover:text-[#0e0c12]"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            Practice
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
