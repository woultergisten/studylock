import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import type {
  CompleteOutcome,
  LessonDraft,
  PersistedState,
  Profile,
  PlacementResult,
  StagedSession,
  Topic,
} from '@/types';
import { createInitialState, completeDay, reconcile } from '@/lib/engine';
import {
  clearLessonDraft,
  clearState,
  loadLessonDraft,
  loadState,
  saveLessonDraft,
  saveState,
} from '@/lib/storage';
import { cancelReminders, notifyLocked, scheduleReminders } from '@/lib/notifications';
import { topicForDay } from '@/data/topics';

type AppContextValue = {
  hydrated: boolean;
  state: PersistedState;
  todayTopic: Topic;
  isLocked: boolean;
  staged: StagedSession | null;
  lessonDraft: LessonDraft | null;
  completeOnboarding: (profile: Profile) => Promise<void>;
  completePlacement: (result: PlacementResult) => void;
  clearPlacement: () => void;
  updateProfile: (patch: Partial<Profile>) => void;
  stageSession: (session: StagedSession) => void;
  clearStaged: () => void;
  saveDraft: (draft: LessonDraft) => void;
  discardDraft: () => void;
  completeSession: (quizScore: number, quizTotal: number) => CompleteOutcome | null;
  refresh: () => void;
  resetAll: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<PersistedState>(() => createInitialState());
  const [staged, setStaged] = useState<StagedSession | null>(null);
  const [lessonDraft, setLessonDraft] = useState<LessonDraft | null>(null);
  const stateRef = useRef(state);
  const stagedRef = useRef<StagedSession | null>(null);

  const commit = useCallback((next: PersistedState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [loaded, draft] = await Promise.all([loadState(), loadLessonDraft()]);
      if (!alive) return;
      const result = reconcile(loaded);
      stateRef.current = result.state;
      setState(result.state);
      setLessonDraft(draft);
      setHydrated(true);
      if (result.becameLocked && result.state.profile) {
        void notifyLocked(result.state.profile);
      }
      if (result.state.profile) {
        void scheduleReminders(result.state.profile);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveState(state);
  }, [state, hydrated]);

  const refresh = useCallback(() => {
    const result = reconcile(stateRef.current);
    if (result.changed) {
      commit(result.state);
    }
    if (result.becameLocked && result.state.profile) {
      void notifyLocked(result.state.profile);
    }
  }, [commit]);

  useEffect(() => {
    if (!hydrated) return;
    refresh();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    const timer = setInterval(refresh, 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [hydrated, refresh]);

  const completeOnboarding = useCallback(
    async (profile: Profile) => {
      const next = createInitialState(profile);
      commit(next);
      await saveState(next);
      void scheduleReminders(profile);
    },
    [commit],
  );

  const updateProfile = useCallback(
    (patch: Partial<Profile>) => {
      const current = stateRef.current;
      if (!current.profile) return;
      const nextProfile = { ...current.profile, ...patch };
      const next: PersistedState = {
        ...current,
        profile: nextProfile,
      };
      commit(next);
      void saveState(next);
      void scheduleReminders(nextProfile);
    },
    [commit],
  );

  const completePlacement = useCallback(
    (result: PlacementResult) => {
      const next = { ...stateRef.current, placement: result };
      commit(next);
      void saveState(next);
    },
    [commit],
  );

  const clearPlacement = useCallback(() => {
    const next = { ...stateRef.current, placement: null };
    commit(next);
    void saveState(next);
  }, [commit]);

  const stageSession = useCallback((session: StagedSession) => {
    stagedRef.current = session;
    setStaged(session);
  }, []);

  const clearStaged = useCallback(() => {
    stagedRef.current = null;
    setStaged(null);
  }, []);

  const saveDraft = useCallback((draft: LessonDraft) => {
    setLessonDraft(draft);
    void saveLessonDraft(draft);
  }, []);

  const discardDraft = useCallback(() => {
    setLessonDraft(null);
    void clearLessonDraft();
  }, []);

  const completeSession = useCallback(
    (quizScore: number, quizTotal: number): CompleteOutcome | null => {
      const current = stateRef.current;
      const session = stagedRef.current;
      if (!session) return null;
      const outcome = completeDay(current, {
        topicId: session.topicId,
        minutes: session.minutes,
        answers: session.answers,
        quizScore,
        quizTotal,
      });
      stagedRef.current = null;
      setStaged(null);
      if (outcome.state !== current) {
        commit(outcome.state);
      }
      return outcome;
    },
    [commit],
  );

  const resetAll = useCallback(async () => {
    await clearState();
    await clearLessonDraft();
    await cancelReminders();
    stagedRef.current = null;
    setStaged(null);
    setLessonDraft(null);
    const next = createInitialState();
    commit(next);
    await saveState(next);
  }, [commit]);

  const todayTopic = useMemo(
    () => topicForDay(state.startedDay, new Date(), state.placement?.level),
    [state.startedDay, state.placement?.level],
  );

  const value: AppContextValue = {
    hydrated,
    state,
    todayTopic,
    isLocked: state.lockUntil !== null,
    staged,
    lessonDraft,
    completeOnboarding,
    completePlacement,
    clearPlacement,
    updateProfile,
    stageSession,
    clearStaged,
    saveDraft,
    discardDraft,
    completeSession,
    refresh,
    resetAll,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
