import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Gauge, Guitar, Library } from 'lucide-react';
import type { AppView, FunkLesson, ProgressState } from './types/funk';
import { FunkAudioEngine } from './audio/FunkAudioEngine';
import {
  ALL_LESSONS,
  getLessonById,
  getNextLesson,
  getPrevLesson,
  pickNextLesson,
} from './data/routines';
import {
  loadProgress,
  recordLessonSession,
  saveProgress,
  toggleFavoriteLesson,
  toggleLessonCompleted,
  updateLessonPersonalBest,
} from './utils/storage';
import { LessonLibrary } from './components/LessonLibrary';
import { PracticeStudio } from './components/PracticeStudio';
import { MetronomeLabView } from './components/MetronomeLabView';
import { ProgressView } from './components/ProgressView';

export default function App() {
  const engineRef = useRef<FunkAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new FunkAudioEngine();
  }
  const engine = engineRef.current;

  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [view, setView] = useState<AppView>('library');
  const [activeLesson, setActiveLesson] = useState<FunkLesson>(() =>
    pickNextLesson(loadProgress())
  );

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  const handleSelectLesson = useCallback(
    (lesson: FunkLesson) => {
      engine.stop();
      setActiveLesson(lesson);
      setView('studio');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [engine]
  );

  const handleSwitchView = (nextView: AppView) => {
    if (nextView === view) return;
    engine.stop();
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleCompleted = useCallback((lessonId: string) => {
    setProgress((prev) => toggleLessonCompleted(prev, lessonId));
  }, []);

  const handleToggleFavorite = useCallback((lessonId: string) => {
    setProgress((prev) => toggleFavoriteLesson(prev, lessonId));
  }, []);

  const handleLogSession = useCallback(
    (params: { durationSec: number; maxBpm: number; markCompleted: boolean }) => {
      setProgress((prev) =>
        recordLessonSession(prev, {
          lessonId: activeLesson.id,
          durationSec: params.durationSec,
          maxBpm: params.maxBpm,
          markCompleted: params.markCompleted,
        })
      );
    },
    [activeLesson.id]
  );

  const handleSavePb = useCallback(
    (bpm: number) => {
      setProgress((prev) => updateLessonPersonalBest(prev, activeLesson.id, bpm));
    },
    [activeLesson.id]
  );

  const prevLesson = useMemo(() => getPrevLesson(activeLesson.id), [activeLesson.id]);
  const nextLesson = useMemo(() => getNextLesson(activeLesson.id), [activeLesson.id]);

  const completedCount = useMemo(() => {
    const valid = new Set(progress.completedLessonIds);
    return ALL_LESSONS.filter((l) => valid.has(l.id)).length;
  }, [progress.completedLessonIds]);

  const navItems: { id: AppView; label: string; icon: React.ReactNode }[] = [
    { id: 'library', label: `${ALL_LESSONS.length} Lessons`, icon: <Library className="h-3.5 w-3.5" /> },
    { id: 'studio', label: 'Practice Studio', icon: <Guitar className="h-3.5 w-3.5" /> },
    { id: 'lab', label: '150° Groove Lab', icon: <Gauge className="h-3.5 w-3.5" /> },
    { id: 'progress', label: 'Progress', icon: <BarChart3 className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen text-[#f3eef9]">
      {/* Top Studio Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#241e31] bg-[#0e0c12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => handleSwitchView('library')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-[#0e0c12] shadow-[0_0_18px_rgba(249,115,22,0.35)]">
              <Guitar className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold leading-none tracking-tight text-white">
                Funk<span className="text-orange-400">Pocket</span>
              </div>
              <div className="mt-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#8d80a3]">
                16th-Note Rhythm Guitar
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-[#262033] bg-[#14111b] p-1">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchView(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                    active
                      ? 'bg-orange-500/20 text-orange-200 ring-1 ring-orange-500/40'
                      : 'text-[#9b8db2] hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 font-mono text-[11px] text-[#9b8db2] md:flex">
            <span className="rounded-lg border border-[#262033] bg-[#16131d] px-2.5 py-1 tabular-nums">
              <span className="font-bold text-emerald-300">{completedCount}</span>/{ALL_LESSONS.length} Mastered
            </span>
            {progress.streakDays > 0 && (
              <span className="rounded-lg border border-amber-500/30 bg-amber-500/12 px-2.5 py-1 text-amber-200 tabular-nums">
                {progress.streakDays}d streak
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {view === 'library' && (
          <LessonLibrary
            progress={progress}
            onSelectLesson={handleSelectLesson}
            onToggleCompleted={handleToggleCompleted}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {view === 'studio' && (
          <PracticeStudio
            engine={engine}
            lesson={activeLesson}
            totalLessonCount={ALL_LESSONS.length}
            isCompleted={progress.completedLessonIds.includes(activeLesson.id)}
            isFavorite={progress.favoriteLessonIds.includes(activeLesson.id)}
            personalBestBpm={progress.personalBests[activeLesson.id]}
            prevLesson={prevLesson}
            nextLesson={nextLesson}
            onBack={() => handleSwitchView('library')}
            onSelectLesson={handleSelectLesson}
            onToggleCompleted={() => handleToggleCompleted(activeLesson.id)}
            onToggleFavorite={() => handleToggleFavorite(activeLesson.id)}
            onSavePersonalBest={handleSavePb}
            onLogSession={handleLogSession}
          />
        )}

        {view === 'lab' && <MetronomeLabView engine={engine} />}

        {view === 'progress' && (
          <ProgressView
            progress={progress}
            onImportProgress={(next) => setProgress(next)}
            onSelectLessonId={(id) => {
              const found = getLessonById(id);
              if (found) handleSelectLesson(found);
            }}
          />
        )}
      </main>
    </div>
  );
}
