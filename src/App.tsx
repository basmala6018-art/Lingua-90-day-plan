import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Home,
  Library,
  Loader2,
  MessageSquare,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import {
  applyCheckIn,
  createInitialState,
  getUnlockDayForLevel,
  loadLearnerState,
  saveLearnerState,
} from './lib/storage';
import type {
  AppTab,
  ChatMessage,
  LearnerState,
  PersonalizedRoadmap,
  PlacementResult,
  SkillType,
  VideoResource,
} from './types/learning';
import { FREE_PREVIEW_MAX_DAY } from './types/supabase';
import { AccessPendingGate } from './components/AccessPendingGate';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminKeyButton } from './components/AdminKeyButton';
import { AuthGate } from './components/AuthGate';
import { DrillsView } from './components/DrillsView';
import { PlacementTest } from './components/PlacementTest';
import { ResourcesView } from './components/ResourcesView';
import { ResourceViewerModal } from './components/ResourceViewerModal';
import { RoadmapView } from './components/RoadmapView';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TodayView } from './components/TodayView';
import { TutorPanel } from './components/TutorPanel';
import { WhatsAppContactButton } from './components/WhatsAppContactButton';

const BASE_NAV_ITEMS: {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Today', mobileLabel: 'Today', icon: Home },
  { id: 'roadmap', label: 'Roadmap', mobileLabel: 'Roadmap', icon: CalendarDays },
  { id: 'drills', label: 'Drills', mobileLabel: 'Drills', icon: BookOpen },
  { id: 'resources', label: 'Resources', mobileLabel: 'Resources', icon: Library },
  { id: 'tutor', label: 'AI Tutor', mobileLabel: 'Tutor', icon: MessageSquare },
];

export default function App() {
  const {
    isConfigured,
    loading: authLoading,
    user,
    profile,
    userRoadmap,
    isAdmin,
    adminPasscodeActive,
    hasActiveAccess,
    syncLearningProgress,
    saveUserRoadmap,
  } = useAuth();

  const [state, setState] = useState<LearnerState>(() => loadLearnerState());
  const [localRoadmap, setLocalRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [activeSkill, setActiveSkill] = useState<SkillType>('reading');
  const [showPlacement, setShowPlacement] = useState<boolean>(
    () => !loadLearnerState().hasCompletedPlacement
  );
  const [showUpgradeGate, setShowUpgradeGate] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorDrawerOpen, setTutorDrawerOpen] = useState(false);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<string | undefined>(undefined);
  const [viewerResource, setViewerResource] = useState<VideoResource | null>(null);
  const [viewerPlaylist, setViewerPlaylist] = useState<VideoResource[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const isPassActive = !isConfigured || hasActiveAccess || adminPasscodeActive;
  const activeRoadmap = isConfigured ? userRoadmap?.roadmap_json ?? null : localRoadmap;

  // Sync non-privileged learning fields from live Supabase profile into React state
  useEffect(() => {
    if (!profile) return;
    setState((prev) => ({
      ...prev,
      cefrLevel: profile.cefr_level ?? prev.cefrLevel,
      currentDay: profile.current_day ?? prev.currentDay,
      unlockedUpToDay: Math.max(prev.unlockedUpToDay, profile.unlocked_up_to_day ?? 1),
      xp: Math.max(prev.xp, profile.xp ?? 0),
      streak: Math.max(prev.streak, profile.streak ?? 0),
      lastCheckInDate: profile.last_check_in_date ?? prev.lastCheckInDate,
      dailyGoalMinutes: profile.daily_goal_minutes ?? prev.dailyGoalMinutes,
    }));
  }, [
    profile?.id,
    profile?.cefr_level,
    profile?.current_day,
    profile?.unlocked_up_to_day,
    profile?.xp,
    profile?.streak,
    profile?.last_check_in_date,
    profile?.daily_goal_minutes,
  ]);

  // Persist drill checkmarks & chat history locally (never role/access_status/payment status)
  useEffect(() => {
    saveLearnerState(state);
  }, [state]);

  // If live role is revoked while viewing Admin tab, bounce safely to Today
  useEffect(() => {
    if (activeTab === 'admin' && !isAdmin && !adminPasscodeActive) {
      setActiveTab('today');
    }
  }, [activeTab, isAdmin, adminPasscodeActive]);

  // Automatically dismiss upgrade gate when Realtime unlocks the 90-day pass
  useEffect(() => {
    if (isPassActive && showUpgradeGate) {
      setShowUpgradeGate(false);
      setToast('90-day pass active! Days 8–90 are now unlocked.');
    }
  }, [isPassActive, showUpgradeGate]);

  // Keep free-tier active day within Days 1–7 preview window
  useEffect(() => {
    if (!isPassActive && state.currentDay > FREE_PREVIEW_MAX_DAY) {
      setState((prev) => ({ ...prev, currentDay: 1 }));
    }
  }, [isPassActive, state.currentDay]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  const handleOpenResource = (resource: VideoResource, playlist: VideoResource[] = []) => {
    setViewerResource(resource);
    setViewerPlaylist(playlist);
  };

  const handleAdminUnlocked = () => {
    setActiveTab('admin');
    setSettingsOpen(false);
    showToast('Admin dashboard unlocked.');
  };

  // When Supabase is configured, strictly enforce live auth + live 90-day access
  // (unless an authenticated server-verified admin passcode session is active)
  if (isConfigured && authLoading && !adminPasscodeActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" aria-hidden="true" />
        <p className="text-sm font-medium">Verifying live access status...</p>
      </div>
    );
  }

  if (isConfigured && !user && !adminPasscodeActive) {
    return <AuthGate onAdminUnlocked={handleAdminUnlocked} />;
  }

  if (isConfigured && user && !isPassActive && showUpgradeGate) {
    return (
      <AccessPendingGate
        onAdminUnlocked={handleAdminUnlocked}
        onClose={() => setShowUpgradeGate(false)}
      />
    );
  }

  const navItems =
    isAdmin || adminPasscodeActive
      ? [
          ...BASE_NAV_ITEMS,
          { id: 'admin' as AppTab, label: 'Admin', mobileLabel: 'Admin', icon: ShieldCheck },
        ]
      : BASE_NAV_ITEMS;

  const handlePlacementComplete = async (
    result: PlacementResult,
    roadmap: PersonalizedRoadmap | null
  ) => {
    const unlockDay = getUnlockDayForLevel(result.level);
    const startingDay = isPassActive ? unlockDay : 1;
    const nextUnlockedCap = isPassActive ? unlockDay : FREE_PREVIEW_MAX_DAY;

    setState((prev) => {
      const checked = applyCheckIn(prev);
      const nextUnlocked = Math.max(prev.unlockedUpToDay, nextUnlockedCap);
      if (isConfigured && user) {
        void syncLearningProgress({
          cefr_level: result.level,
          current_day: startingDay,
          unlocked_up_to_day: nextUnlocked,
          streak: checked.streak,
          last_check_in_date: checked.lastCheckInDate,
        });
      }
      return {
        ...checked,
        hasCompletedPlacement: true,
        placementResult: result,
        cefrLevel: result.level,
        currentDay: startingDay,
        unlockedUpToDay: nextUnlocked,
      };
    });

    if (roadmap) {
      if (isConfigured && user) {
        const res = await saveUserRoadmap(result.level, roadmap);
        if (res.error) {
          showToast(`Roadmap generated, but Supabase sync failed: ${res.error}`);
        } else {
          showToast(`Personalized CEFR ${result.level} roadmap saved to your account.`);
        }
      } else {
        setLocalRoadmap(roadmap);
        showToast(`Personalized CEFR ${result.level} roadmap generated.`);
      }
    } else {
      showToast(`Placement saved: CEFR ${result.level}`);
    }

    setShowPlacement(false);
    setActiveTab('roadmap');
  };

  const handlePlacementSkip = () => {
    setState((prev) => ({
      ...prev,
      hasCompletedPlacement: true,
    }));
    setShowPlacement(false);
  };

  const handleCheckIn = () => {
    setState((prev) => {
      const next = applyCheckIn(prev);
      if (next.lastCheckInDate !== prev.lastCheckInDate) {
        if (isConfigured && user) {
          void syncLearningProgress({
            streak: next.streak,
            last_check_in_date: next.lastCheckInDate,
          });
        }
        showToast(
          `Daily check-in logged! Streak: ${next.streak} ${next.streak === 1 ? 'day' : 'days'}.`
        );
      } else {
        showToast('You are already checked in for today.');
      }
      return next;
    });
  };

  const handleCompleteDrill = (day: number, skill: SkillType) => {
    setState((prev) => {
      const current = prev.completedDrills[day] ?? {};
      if (current[skill]) return prev;
      const updated = { ...current, [skill]: true };
      const allFiveDone =
        updated.reading &&
        updated.writing &&
        updated.speaking &&
        updated.listening &&
        updated.accent;

      let nextCompletedDays = prev.completedDays;
      let nextXp = prev.xp + 10;
      let nextUnlocked = prev.unlockedUpToDay;

      if (allFiveDone && !prev.completedDays.includes(day)) {
        nextCompletedDays = [...prev.completedDays, day].sort((a, b) => a - b);
        nextXp = prev.xp + 50;
        nextUnlocked = Math.max(nextUnlocked, Math.min(90, day + 1));
        showToast(`All 5 drills done for Day ${day}! +50 XP earned.`);
      } else {
        showToast(`${skill.charAt(0).toUpperCase() + skill.slice(1)} drill completed (+10 XP).`);
      }

      const checked = applyCheckIn(prev);
      if (isConfigured && user) {
        void syncLearningProgress({
          xp: nextXp,
          streak: checked.streak,
          last_check_in_date: checked.lastCheckInDate,
          unlocked_up_to_day: nextUnlocked,
        });
      }

      return {
        ...checked,
        completedDrills: {
          ...prev.completedDrills,
          [day]: updated,
        },
        completedDays: nextCompletedDays,
        xp: nextXp,
        unlockedUpToDay: nextUnlocked,
      };
    });
  };

  const handleCompleteDay = (day: number) => {
    setState((prev) => {
      if (prev.completedDays.includes(day)) return prev;
      const nextCompletedDays = [...prev.completedDays, day].sort((a, b) => a - b);
      const nextUnlocked = Math.max(prev.unlockedUpToDay, Math.min(90, day + 1));
      const nextXp = prev.xp + 50;
      const checked = applyCheckIn(prev);
      if (isConfigured && user) {
        void syncLearningProgress({
          xp: nextXp,
          streak: checked.streak,
          last_check_in_date: checked.lastCheckInDate,
          unlocked_up_to_day: nextUnlocked,
        });
      }
      showToast(`Day ${day} complete! +50 XP added.`);
      return {
        ...checked,
        completedDays: nextCompletedDays,
        xp: nextXp,
        unlockedUpToDay: nextUnlocked,
      };
    });
  };

  const handleSelectDay = (day: number) => {
    if (!isPassActive && day > FREE_PREVIEW_MAX_DAY) {
      setShowUpgradeGate(true);
      return;
    }
    setState((prev) => ({ ...prev, currentDay: day }));
    if (isConfigured && user) {
      void syncLearningProgress({ current_day: day });
    }
    setActiveTab('today');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDrill = (skill: SkillType) => {
    setActiveSkill(skill);
    setActiveTab('drills');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTutorDrawer = (prompt?: string) => {
    if (prompt) setPendingTutorPrompt(prompt);
    setTutorDrawerOpen(true);
  };

  const handleAddTutorMessage = (msg: ChatMessage) => {
    setState((prev) => ({
      ...prev,
      tutorMessages: [...prev.tutorMessages.slice(-39), msg],
    }));
  };

  const handleClearTutorMessages = () => {
    setState((prev) => ({ ...prev, tutorMessages: [] }));
  };

  const handleUpdateDailyGoal = (dailyGoalMinutes: number) => {
    setState((prev) => ({ ...prev, dailyGoalMinutes }));
    if (isConfigured && user) {
      void syncLearningProgress({ daily_goal_minutes: dailyGoalMinutes });
    }
  };

  const handleResetProgress = () => {
    const fresh = createInitialState();
    setState(fresh);
    setShowPlacement(true);
    setActiveTab('today');
    showToast('Local drill history reset.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Desktop Top Navigation */}
      <header className="hidden md:block sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Cadence
          </button>

          <nav className="flex items-center gap-7 text-sm font-medium" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-indigo-600"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Settings
          </button>
        </div>
      </header>

      {/* Mobile Compact Sticky Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-md px-4">
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Cadence
        </button>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open settings"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <Settings className="h-5 w-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'today' && (
          <TodayView
            state={state}
            roadmap={activeRoadmap}
            isPassActive={isPassActive}
            onOpenUpgrade={() => setShowUpgradeGate(true)}
            onCheckIn={handleCheckIn}
            onCompleteDay={handleCompleteDay}
            onOpenDrill={handleOpenDrill}
            onOpenTutorDrawer={handleOpenTutorDrawer}
            onOpenRoadmap={() => setActiveTab('roadmap')}
            onOpenResource={(res) => handleOpenResource(res)}
          />
        )}

        {activeTab === 'roadmap' && (
          <RoadmapView
            state={state}
            roadmap={activeRoadmap}
            isPassActive={isPassActive}
            onOpenUpgrade={() => setShowUpgradeGate(true)}
            onSelectDay={handleSelectDay}
            onRetakePlacement={() => setShowPlacement(true)}
            onOpenResource={(res) => handleOpenResource(res)}
          />
        )}

        {activeTab === 'drills' && (
          <DrillsView
            state={state}
            roadmap={activeRoadmap}
            activeSkill={activeSkill}
            onSelectSkill={setActiveSkill}
            onCompleteDrill={handleCompleteDrill}
            onOpenTutorDrawer={handleOpenTutorDrawer}
          />
        )}

        {activeTab === 'resources' && (
          <ResourcesView
            defaultLevel={state.cefrLevel}
            onOpenResource={handleOpenResource}
          />
        )}

        {activeTab === 'tutor' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-indigo-700">Text-Only Coaching</p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
                AI English Tutor
              </h1>
            </div>
            <TutorPanel
              state={state}
              roadmap={activeRoadmap}
              messages={state.tutorMessages}
              onAddMessage={handleAddTutorMessage}
              onClearMessages={handleClearTutorMessages}
              variant="page"
            />
          </div>
        )}

        {activeTab === 'admin' && (isAdmin || adminPasscodeActive) && <AdminDashboard />}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 grid ${
          navItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'
        } h-16 pb-safe items-center border-t border-slate-200 bg-white/95 backdrop-blur-md`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`}
                aria-hidden="true"
              />
              <span className="text-[10px] font-medium leading-none tracking-tight">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Persistent Slide-Out AI Tutor Drawer */}
      {tutorDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="AI Tutor Drawer"
        >
          <div className="h-full w-full max-w-md shadow-2xl border-l border-slate-200 bg-white">
            <TutorPanel
              state={state}
              roadmap={activeRoadmap}
              messages={state.tutorMessages}
              onAddMessage={handleAddTutorMessage}
              onClearMessages={handleClearTutorMessages}
              variant="drawer"
              onCloseDrawer={() => setTutorDrawerOpen(false)}
              initialDraft={pendingTutorPrompt}
              onDraftConsumed={() => setPendingTutorPrompt(undefined)}
            />
          </div>
        </div>
      )}

      {/* Settings & Live Access Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onRetakePlacement={() => setShowPlacement(true)}
        onUpdateDailyGoal={handleUpdateDailyGoal}
        onResetProgress={handleResetProgress}
        onOpenAdmin={() => setActiveTab('admin')}
      />

      {/* Initial / Retake CEFR Placement Test */}
      {showPlacement && activeTab !== 'admin' && (
        <PlacementTest
          dailyGoalMinutes={state.dailyGoalMinutes}
          freePreviewOnly={!isPassActive}
          onComplete={(result, roadmap) => void handlePlacementComplete(result, roadmap)}
          onSkip={handlePlacementSkip}
          canClose={state.hasCompletedPlacement}
        />
      )}

      {/* In-App Video & Study Resource Viewer */}
      <ResourceViewerModal
        resource={viewerResource}
        playlist={viewerPlaylist}
        onClose={() => setViewerResource(null)}
        onSelectResource={(next) => setViewerResource(next)}
        onAskTutor={(prompt) => handleOpenTutorDrawer(prompt)}
      />

      {/* Hidden Admin Key Icon (bottom-left corner when locked) */}
      {!isAdmin && !adminPasscodeActive && (
        <AdminKeyButton aboveMobileNav onUnlocked={handleAdminUnlocked} />
      )}

      {/* WhatsApp Contact Us Button (bottom-right corner, hidden on mobile Tutor tab to keep input clear) */}
      {activeTab !== 'admin' && !tutorDrawerOpen && (
        <WhatsAppContactButton
          variant="floating"
          aboveMobileNav
          hideOnMobile={activeTab === 'tutor'}
        />
      )}

      {/* Subtle Toast Confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
