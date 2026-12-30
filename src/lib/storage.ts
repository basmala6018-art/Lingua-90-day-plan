import type { CEFRLevel, LearnerState } from '../types/learning';

export const STORAGE_KEY = 'cadence_english_state_v1';

export function getUnlockDayForLevel(level: CEFRLevel): number {
  switch (level) {
    case 'A1':
      return 1;
    case 'A2':
      return 11;
    case 'B1':
      return 31;
    case 'B2':
      return 46;
    case 'C1':
      return 61;
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isYesterday(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date(`${getTodayIsoDate()}T00:00:00`);
  const diffDays = Math.round((today.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

export function createInitialState(): LearnerState {
  return {
    hasCompletedPlacement: false,
    placementResult: null,
    cefrLevel: 'A2',
    currentDay: 1,
    unlockedUpToDay: 1,
    completedDays: [],
    completedDrills: {},
    xp: 0,
    streak: 0,
    lastCheckInDate: null,
    tutorMessages: [],
    dailyGoalMinutes: 20,
  };
}

export function loadLearnerState(): LearnerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<LearnerState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
      completedDrills:
        parsed.completedDrills && typeof parsed.completedDrills === 'object'
          ? parsed.completedDrills
          : {},
      tutorMessages: Array.isArray(parsed.tutorMessages) ? parsed.tutorMessages.slice(-40) : [],
      currentDay:
        typeof parsed.currentDay === 'number'
          ? Math.min(90, Math.max(1, parsed.currentDay))
          : 1,
      unlockedUpToDay:
        typeof parsed.unlockedUpToDay === 'number'
          ? Math.min(90, Math.max(1, parsed.unlockedUpToDay))
          : 1,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
      streak: typeof parsed.streak === 'number' && parsed.streak >= 0 ? parsed.streak : 0,
    };
  } catch {
    return createInitialState();
  }
}

export function saveLearnerState(state: LearnerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function applyCheckIn(state: LearnerState): LearnerState {
  const today = getTodayIsoDate();
  if (state.lastCheckInDate === today) {
    return state;
  }
  const nextStreak = isYesterday(state.lastCheckInDate) ? state.streak + 1 : 1;
  return {
    ...state,
    streak: nextStreak,
    lastCheckInDate: today,
  };
}
