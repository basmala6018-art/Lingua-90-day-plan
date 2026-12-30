import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Flame, Lock, Play, PlayCircle } from 'lucide-react';
import {
  PHASES,
  getResolvedDays,
  getResolvedWeekThemes,
} from '../data/curriculum';
import { getResourceById } from '../data/resources';
import type { LearnerState, PersonalizedRoadmap, PhaseId, VideoResource } from '../types/learning';
import { FREE_PREVIEW_MAX_DAY } from '../types/supabase';
import { SafeImage } from './SafeImage';

interface RoadmapViewProps {
  state: LearnerState;
  roadmap?: PersonalizedRoadmap | null;
  isPassActive?: boolean;
  onOpenUpgrade?: () => void;
  onSelectDay: (day: number) => void;
  onRetakePlacement: () => void;
  onOpenResource?: (resource: VideoResource) => void;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  state,
  roadmap = null,
  isPassActive = true,
  onOpenUpgrade,
  onSelectDay,
  onRetakePlacement,
  onOpenResource,
}) => {
  const [selectedPhase, setSelectedPhase] = useState<'all' | PhaseId>('all');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const resolvedDays = useMemo(() => getResolvedDays(roadmap), [roadmap]);
  const resolvedWeekThemes = useMemo(() => getResolvedWeekThemes(roadmap), [roadmap]);

  const weeks = useMemo(() => {
    const grouped: Record<number, typeof resolvedDays> = {};
    for (const day of resolvedDays) {
      if (selectedPhase !== 'all' && day.phase !== selectedPhase) continue;
      if (!grouped[day.week]) grouped[day.week] = [];
      grouped[day.week].push(day);
    }
    return Object.entries(grouped).map(([weekNum, days]) => ({
      week: Number(weekNum),
      theme: resolvedWeekThemes[Number(weekNum)],
      days,
    }));
  }, [resolvedDays, resolvedWeekThemes, selectedPhase]);

  const progressionUnlockedDay = Math.max(
    state.unlockedUpToDay,
    state.currentDay,
    state.completedDays.length > 0 ? Math.max(...state.completedDays) + 1 : 1
  );

  // Free tier strictly previews Days 1-7; Days 8-90 require live active 90-day pass
  const effectiveMaxDay = isPassActive ? progressionUnlockedDay : FREE_PREVIEW_MAX_DAY;

  const handleDayClick = (day: number) => {
    if (!isPassActive && day > FREE_PREVIEW_MAX_DAY) {
      setLockedNotice(
        `Day ${day} is part of the full 90-day curriculum. Your personalized roadmap is saved—activate your 90-day pass to unlock Days 8–90.`
      );
      onOpenUpgrade?.();
      return;
    }
    if (isPassActive && day > effectiveMaxDay) {
      setLockedNotice(
        `Day ${day} is locked. Complete earlier days (+50 XP each) or retake the placement test to regenerate your plan.`
      );
      return;
    }
    setLockedNotice(null);
    onSelectDay(day);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">
            {roadmap ? 'Personalized 12-Week Curriculum' : '12-Week Curriculum'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            Your 90-Day Roadmap
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {isPassActive
              ? 'Three structured phases from foundation to mastery. Earn +50 XP for every completed day.'
              : 'Free preview unlocked for Days 1–7. Days 8–90 are saved and unlock immediately when your 90-day pass is active.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm">
          <div>
            <span className="text-xs text-slate-500 block">Completed</span>
            <span className="font-display font-bold text-slate-900 tabular-nums">
              {state.completedDays.length} / 90
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Streak</span>
            <span className="inline-flex items-center gap-1 font-display font-bold text-emerald-700 tabular-nums">
              <Flame className="h-4 w-4" aria-hidden="true" />
              {state.streak}d
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">XP Earned</span>
            <span className="font-display font-bold text-indigo-700 tabular-nums">{state.xp} XP</span>
          </div>
        </div>
      </div>

      {/* Personalized Roadmap Summary Banner */}
      {roadmap && (
        <section className="rounded-3xl border border-indigo-200 bg-indigo-50/40 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-semibold text-indigo-800">
                Tailored for CEFR {state.cefrLevel}
                {roadmap.fallbackUsed && roadmap.provider === 'deepseek'
                  ? ' · generated via DeepSeek fallback'
                  : ' · generated with Gemini'}
              </p>
              <p className="text-sm leading-relaxed text-slate-700">{roadmap.summary}</p>
            </div>
            <button
              type="button"
              onClick={onRetakePlacement}
              className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 whitespace-nowrap shrink-0"
            >
              Regenerate Plan
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-indigo-100 pt-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Your 90-day goal</p>
              <p className="mt-1 text-slate-600">{roadmap.goals}</p>
            </div>
            <div>
              <p className="font-semibold text-emerald-800">Strengths</p>
              <p className="mt-1 text-slate-600">
                {roadmap.strengths.length > 0 ? roadmap.strengths.join(' · ') : 'Solid starting consistency'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-amber-800">Priority focus areas</p>
              <p className="mt-1 text-slate-600">
                {roadmap.weakAreas.length > 0 ? roadmap.weakAreas.join(' · ') : 'Balanced speaking & grammar'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Free-tier Access Gate Callout */}
      {!isPassActive && onOpenUpgrade && (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <div>
            <p className="font-display text-sm font-bold text-amber-950">
              Free Preview: Days 1–7 Unlocked
            </p>
            <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">
              Your personalized Days 8–90 plan is safely preserved in your account. Activate your 90-day pass (350 EGP via InstaPay) to unlock all remaining days instantaneously.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Activate 90-Day Pass
          </button>
        </section>
      )}

      {/* Three Phase Editorial Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PHASES.map((phase) => {
          const isSelected = selectedPhase === phase.id;
          const phaseCompleted = resolvedDays.filter(
            (d) => d.phase === phase.id && state.completedDays.includes(d.day)
          ).length;

          return (
            <button
              key={phase.id}
              type="button"
              onClick={() => setSelectedPhase(isSelected ? 'all' : phase.id)}
              className={`group flex flex-col overflow-hidden rounded-3xl border text-left transition-colors ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <SafeImage
                  src={phase.imageUrl}
                  alt={phase.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  fallbackLabel={`Phase ${phase.number}: ${phase.name}`}
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-indigo-700">
                    Phase {phase.number} · {phase.rangeLabel}
                  </span>
                  <span className="tabular-nums">{phaseCompleted}/30 done</span>
                </div>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900">{phase.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{phase.tagline}</p>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${(phaseCompleted / 30) * 100}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {([
            { id: 'all', label: 'All 12 Weeks' },
            { id: 'foundation', label: 'Phase 1' },
            { id: 'fluency', label: 'Phase 2' },
            { id: 'mastery', label: 'Phase 3' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedPhase(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedPhase === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onRetakePlacement}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap shrink-0"
        >
          Retake placement & personalize plan
        </button>
      </div>

      {lockedNotice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {lockedNotice}
        </div>
      )}

      {/* Week-by-Week Timeline */}
      <div className="space-y-6">
        {weeks.map(({ week, theme, days }) => (
          <section key={week} className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Week {week}: {theme.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Days {days[0].day}–{days[days.length - 1].day} · +50 XP per completed day
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {days.filter((d) => state.completedDays.includes(d.day)).length}/{days.length} completed
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {days.map((lesson) => {
                const isCompleted = state.completedDays.includes(lesson.day);
                const isCurrent = state.currentDay === lesson.day;
                const gatedByPass = !isPassActive && lesson.day > FREE_PREVIEW_MAX_DAY;
                const isUnlocked = !gatedByPass && (isPassActive ? lesson.day <= effectiveMaxDay : true);
                const resource = getResourceById(lesson.resourceId);

                return (
                  <div
                    key={lesson.day}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors min-h-[138px] ${
                      isCompleted
                        ? 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-300'
                        : isCurrent
                        ? 'border-indigo-500 bg-indigo-50/50'
                        : isUnlocked
                        ? 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
                        : 'border-slate-100 bg-slate-50/70 text-slate-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleDayClick(lesson.day)}
                      className="flex flex-1 flex-col justify-between text-left"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className={`font-mono text-xs font-medium tabular-nums ${
                            isCompleted
                              ? 'text-emerald-800'
                              : isCurrent
                              ? 'text-indigo-700'
                              : isUnlocked
                              ? 'text-slate-600'
                              : 'text-slate-400'
                          }`}
                        >
                          Day {lesson.day}
                        </span>
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Done
                          </span>
                        ) : isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700">
                            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Today
                          </span>
                        ) : gatedByPass ? (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-medium">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            Pass
                          </span>
                        ) : !isUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            Locked
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 tabular-nums">+50 XP</span>
                        )}
                      </div>

                      <div className="mt-3 w-full">
                        <p
                          className={`font-display text-sm font-semibold leading-snug ${
                            isUnlocked ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {lesson.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2">{lesson.grammarTopic}</p>
                      </div>
                    </button>

                    {isUnlocked && (
                      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                        {onOpenResource ? (
                          <button
                            type="button"
                            onClick={() => onOpenResource(resource)}
                            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-800 truncate"
                          >
                            <Play className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
                            <span className="truncate">Watch: {resource.skill}</span>
                          </button>
                        ) : (
                          <a
                            href={resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-800 truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{resource.platform}: {resource.skill}</span>
                          </a>
                        )}
                        <span className="text-slate-400 tabular-nums shrink-0">{resource.duration}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
