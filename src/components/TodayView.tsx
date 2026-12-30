import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Headphones,
  MessageSquare,
  Mic,
  PenTool,
  Volume2,
} from 'lucide-react';
import { HERO_IMAGE_URL, PHASE_MAP, getResolvedDayLesson } from '../data/curriculum';
import { getResourceById } from '../data/resources';
import { getTodayIsoDate } from '../lib/storage';
import type {
  DayDrillProgress,
  LearnerState,
  PersonalizedRoadmap,
  SkillType,
  VideoResource,
} from '../types/learning';
import { ProgressRing } from './ProgressRing';
import { ResourceCard } from './ResourceCard';
import { SafeImage } from './SafeImage';

interface TodayViewProps {
  state: LearnerState;
  roadmap?: PersonalizedRoadmap | null;
  isPassActive?: boolean;
  onOpenUpgrade?: () => void;
  onCheckIn: () => void;
  onCompleteDay: (day: number) => void;
  onOpenDrill: (skill: SkillType) => void;
  onOpenTutorDrawer: (prompt?: string) => void;
  onOpenRoadmap: () => void;
  onOpenResource?: (resource: VideoResource) => void;
}

const DRILL_ITEMS: {
  id: SkillType;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'reading', label: 'Reading', subtitle: 'Leveled passage & tap-to-define vocab', icon: BookOpen },
  { id: 'writing', label: 'Writing', subtitle: 'Prompt with instant Gemini review', icon: PenTool },
  { id: 'speaking', label: 'Speaking', subtitle: 'Roleplay with voice-to-text capture', icon: Mic },
  { id: 'listening', label: 'Listening', subtitle: 'Audio-first quiz & transcript toggle', icon: Headphones },
  { id: 'accent', label: 'Accent', subtitle: 'Minimal pairs, stress & IPA guide', icon: Volume2 },
];

export const TodayView: React.FC<TodayViewProps> = ({
  state,
  roadmap = null,
  isPassActive = true,
  onOpenUpgrade,
  onCheckIn,
  onCompleteDay,
  onOpenDrill,
  onOpenTutorDrawer,
  onOpenRoadmap,
  onOpenResource,
}) => {
  const lesson = getResolvedDayLesson(state.currentDay, roadmap);
  const phase = PHASE_MAP[lesson.phase];
  const resource = getResourceById(lesson.resourceId);
  const drillProgress: DayDrillProgress = state.completedDrills[lesson.day] ?? {};
  const completedDrillsCount = DRILL_ITEMS.filter((item) => drillProgress[item.id]).length;
  const isDayCompleted = state.completedDays.includes(lesson.day);
  const checkedInToday = state.lastCheckInDate === getTodayIsoDate();

  return (
    <div className="space-y-8">
      {/* Editorial 2-column hero split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">
                Phase {phase.number}: {phase.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Week {lesson.week}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">CEFR {state.cefrLevel}</span>
              {roadmap && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700">Personalized Plan</span>
                </>
              )}
            </div>

            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.12]">
              Day {lesson.day}: {lesson.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600 max-w-xl">
              {lesson.focus}. Today’s focus: <span className="font-medium text-slate-900">{lesson.grammarTopic}</span>.
            </p>
            {!isPassActive && onOpenUpgrade && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <span>
                  Free preview active: <strong>Days 1–7</strong> unlocked. Activate your 90-day pass to unlock Days 8–90 (your personalized roadmap is saved).
                </span>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Unlock Days 8–90
                </button>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDrill('reading')}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Start Daily Drills
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenTutorDrawer(
                  `Explain today's Day ${lesson.day} topic ("${lesson.grammarTopic}") in simple terms with 2 quick examples.`
                )
              }
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Ask Tutor About Day {lesson.day}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-0 overflow-hidden rounded-3xl border border-slate-200 bg-slate-100">
          <SafeImage
            src={HERO_IMAGE_URL}
            alt="Sunlit minimalist study desk with an indigo hardcover journal and morning coffee"
            className="h-full w-full object-cover"
            fallbackLabel={`Day ${lesson.day} — ${phase.name}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
            <div>
              <p className="text-xs text-slate-200">Estimated session</p>
              <p className="font-display text-lg font-semibold tabular-nums">
                {lesson.estimatedMinutes} min · +{lesson.xpReward} XP
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRoadmap}
              className="rounded-lg bg-white/15 backdrop-blur-sm px-3.5 py-2 text-xs font-medium text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
            >
              View Roadmap
            </button>
          </div>
        </div>
      </section>

      {/* Progress ring + Daily check-in + Compact stats */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 flex items-center gap-6">
          <ProgressRing completed={state.completedDays.length} total={90} size={124} strokeWidth={10} />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">90-Day Progress</h2>
              <p className="mt-0.5 text-sm text-slate-500 tabular-nums">
                {Math.round((state.completedDays.length / 90) * 100)}% complete · {90 - state.completedDays.length} days remaining
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">Total XP</span>
                <span className="font-display font-bold text-slate-900 tabular-nums">{state.xp} XP</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Streak</span>
                <span className="inline-flex items-center gap-1 font-display font-bold text-emerald-700 tabular-nums">
                  <Flame className="h-4 w-4" aria-hidden="true" />
                  {state.streak} {state.streak === 1 ? 'day' : 'days'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Placement</span>
                <span className="font-display font-bold text-indigo-700">{state.cefrLevel}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700">Daily Check-In</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">
                {isDayCompleted
                  ? `Day ${lesson.day} completed (+${lesson.xpReward} XP earned)`
                  : `Complete Day ${lesson.day} for +${lesson.xpReward} XP`}
              </h2>
              <p className="mt-1 text-sm text-slate-600 tabular-nums">
                {completedDrillsCount} of 5 skill drills finished today. Check in to keep your streak active.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
              Goal: {state.dailyGoalMinutes} min/day
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onCheckIn}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                checkedInToday
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              {checkedInToday ? 'Checked in today' : 'Log daily check-in'}
            </button>

            <button
              type="button"
              onClick={() => onCompleteDay(lesson.day)}
              disabled={isDayCompleted}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isDayCompleted
                  ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {isDayCompleted ? (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Day {lesson.day} Complete
                </>
              ) : (
                `Mark Day ${lesson.day} Complete (+50 XP)`
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Five skill drills + Today's curated video */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-display text-xl font-semibold text-slate-900">Today’s Five Drills</h2>
            <span className="text-xs text-slate-500 tabular-nums">{completedDrillsCount}/5 completed</span>
          </div>
          <div className="divide-y divide-slate-200 rounded-3xl border border-slate-200 bg-white overflow-hidden">
            {DRILL_ITEMS.map((item) => {
              const Icon = item.icon;
              const done = Boolean(drillProgress[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDrill(item.id)}
                  className="w-full min-h-[68px] flex items-center gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      done ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-semibold text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      done ? 'text-emerald-700' : 'text-indigo-600'
                    }`}
                  >
                    {done ? 'Done' : 'Practice'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-display text-xl font-semibold text-slate-900">Featured Lesson Video</h2>
            <span className="text-xs text-slate-500">Day {lesson.day}</span>
          </div>
          <ResourceCard resource={resource} onOpen={onOpenResource} />
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Watch the short clip before or after your speaking drill to reinforce natural rhythm and phrasing.
          </p>
        </div>
      </section>
    </div>
  );
};
