import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  Play,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { FunkRoutine, PillarId, ProgressState } from '../types/funk';
import { ALL_ROUTINES, PILLAR_MAP, PILLARS, pickDailyRoutine } from '../data/routines';

interface RoutineLibraryProps {
  progress: ProgressState;
  onSelectRoutine: (routine: FunkRoutine) => void;
  onToggleFavorite: (routineId: string) => void;
}

export function RoutineLibrary({
  progress,
  onSelectRoutine,
  onToggleFavorite,
}: RoutineLibraryProps) {
  const [selectedPillar, setSelectedPillar] = useState<PillarId | 'all'>('all');
  const [selectedLevel, setSelectedLevel] = useState<number | 'all'>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyRemaining, setOnlyRemaining] = useState(false);
  const [search, setSearch] = useState('');

  const dailyPick = useMemo(() => pickDailyRoutine(progress), [progress]);
  const completedSet = useMemo(
    () => new Set(progress.completedRoutineIds),
    [progress.completedRoutineIds]
  );
  const favoriteSet = useMemo(
    () => new Set(progress.favoriteRoutineIds),
    [progress.favoriteRoutineIds]
  );

  const filteredRoutines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_ROUTINES.filter((r) => {
      if (selectedPillar !== 'all' && r.pillar !== selectedPillar) return false;
      if (selectedLevel !== 'all' && r.level !== selectedLevel) return false;
      if (onlyFavorites && !favoriteSet.has(r.id)) return false;
      if (onlyRemaining && completedSet.has(r.id)) return false;
      if (q) {
        const hay = `${r.id} ${r.title} ${r.subtitle} ${r.keyCenter} ${r.chordSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedPillar, selectedLevel, onlyFavorites, onlyRemaining, search, favoriteSet, completedSet]);

  const dailyPillar = PILLAR_MAP[dailyPick.pillar];

  return (
    <div className="space-y-6">
      {/* Today's Recommended 10-Minute Session Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-orange-500/30 bg-gradient-to-br from-[#23192b] via-[#191422] to-[#120f18] p-5 shadow-2xl sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full bg-orange-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-orange-200">
                <Sparkles className="h-3 w-3" />
                Today&apos;s 10-Minute Routine
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${dailyPillar.badgeClass}`}>
                {dailyPillar.shortLabel}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#9c8fb2]">
                {dailyPick.id} · Level {dailyPick.level}/5
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {dailyPick.title}
            </h2>
            <p className="max-w-2xl text-sm text-[#c3b8d6]">{dailyPick.subtitle}</p>

            <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-[#a99cbc]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-orange-400" />
                4 Stages · 10:00
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                {dailyPick.bpmRange[0]} → {dailyPick.bpmRange[1]} BPM
              </span>
              <span className="rounded-md border border-[#302742] bg-[#14111b] px-2 py-0.5 text-cyan-200">
                {dailyPick.chordSummary}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-[#2f2740] bg-[#120f18]/85 px-4 py-2.5 text-center">
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {progress.completedRoutineIds.length}/{ALL_ROUTINES.length}
              </div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#8d80a3]">
                Mastered
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectRoutine(dailyPick)}
              className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 px-6 py-3 text-sm font-bold text-[#0e0c12] shadow-[0_0_26px_rgba(249,115,22,0.35)] transition hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Session
            </button>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="space-y-3">
        {/* Pillar Tabs */}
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
            All ({ALL_ROUTINES.length})
          </button>
          {PILLARS.map((pillar) => {
            const count = ALL_ROUTINES.filter((r) => r.pillar === pillar.id).length;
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
                {pillar.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Search + Level + Status filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#786b8f]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search grooves, keys, chords (e.g. E9, disco)..."
              className="w-full rounded-xl border border-[#262033] bg-[#14111b] py-2 pr-3 pl-9 text-xs text-white placeholder-[#6f6282] outline-none transition focus:border-orange-500/55"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-[#262033] bg-[#14111b] p-0.5">
              {(['all', 1, 2, 3, 4, 5] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-semibold transition ${
                    selectedLevel === lvl
                      ? 'bg-[#2a2338] text-white'
                      : 'text-[#84779a] hover:text-white'
                  }`}
                >
                  {lvl === 'all' ? 'All Lvl' : `L${lvl}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-semibold transition ${
                onlyFavorites
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                  : 'border-[#262033] bg-[#14111b] text-[#8d80a3] hover:text-white'
              }`}
            >
              <Heart className={`h-3 w-3 ${onlyFavorites ? 'fill-current' : ''}`} />
              Saved
            </button>

            <button
              type="button"
              onClick={() => setOnlyRemaining((v) => !v)}
              className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-semibold transition ${
                onlyRemaining
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-[#262033] bg-[#14111b] text-[#8d80a3] hover:text-white'
              }`}
            >
              Uncompleted
            </button>
          </div>
        </div>
      </section>

      {/* Routine Grid */}
      {filteredRoutines.length === 0 ? (
        <div className="rounded-2xl border border-[#262033] bg-[#16131d] p-10 text-center">
          <p className="text-sm text-[#a698bd]">No routines match your current filters.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedPillar('all');
              setSelectedLevel('all');
              setOnlyFavorites(false);
              setOnlyRemaining(false);
              setSearch('');
            }}
            className="mt-3 rounded-lg border border-orange-500/45 bg-orange-500/15 px-3 py-1.5 font-mono text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRoutines.map((routine) => {
            const pillar = PILLAR_MAP[routine.pillar];
            const isCompleted = completedSet.has(routine.id);
            const isFav = favoriteSet.has(routine.id);
            const pb = progress.personalBests[routine.id];

            return (
              <article
                key={routine.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#262033] bg-[#16131d] p-4 shadow-lg transition hover:border-orange-500/45 hover:bg-[#1a1624]"
              >
                <div>
                  <div className="mb-2.5 flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#231d30] px-2 py-0.5 font-mono text-[10px] font-bold text-[#e6dff2]">
                        {routine.id}
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${pillar.badgeClass}`}>
                        {pillar.shortLabel}
                      </span>
                      {routine.swingDefault ? (
                        <span className="rounded-md border border-purple-400/35 bg-purple-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-purple-200">
                          SWING
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isCompleted && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-label="Completed" />
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(routine.id)}
                        className="rounded-md p-1 text-[#786b8f] transition hover:text-rose-400"
                        title={isFav ? 'Remove from favorites' : 'Save favorite'}
                      >
                        <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold leading-snug text-white transition group-hover:text-orange-200">
                    {routine.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#a89bbe]">
                    {routine.subtitle}
                  </p>

                  {/* Difficulty stars + chord summary */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="text-amber-400 tracking-tighter">
                      {'★'.repeat(routine.level)}
                      <span className="text-[#39304a]">{'★'.repeat(5 - routine.level)}</span>
                    </span>
                    <span className="rounded border border-[#2d263d] bg-[#110e17] px-1.5 py-0.5 text-cyan-200">
                      {routine.chordSummary}
                    </span>
                  </div>
                </div>

                {/* Card footer */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#231d30] pt-3">
                  <div className="flex flex-col font-mono text-[10px] text-[#9b8db2]">
                    <span className="tabular-nums">
                      {routine.bpmRange[0]} → {routine.bpmRange[1]} BPM · 10:00
                    </span>
                    {pb ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Trophy className="h-3 w-3" />
                        PB {pb} BPM
                      </span>
                    ) : (
                      <span className="text-[#695d7e]">{routine.keyCenter}</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectRoutine(routine)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-1.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500 hover:text-[#0e0c12]"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    Practice
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
