import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistedState } from '@/types';
import { createInitialState } from '@/lib/engine';

const KEY = 'studylock:state:v1';

export async function loadState(): Promise<PersistedState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      version: 1,
      placement: parsed.placement ?? null,
      days: parsed.days ?? {},
      missedDays: parsed.missedDays ?? [],
      topicStats: parsed.topicStats ?? {},
      badges: parsed.badges ?? [],
      partnerAlerts: parsed.partnerAlerts ?? [],
      lives: typeof parsed.lives === 'number' ? parsed.lives : 3,
    };
  } catch {
    return createInitialState();
  }
}

export async function saveState(state: PersistedState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // The app must keep working even if storage is full or unavailable.
  }
}

export async function clearState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // Ignore storage errors on reset.
  }
}
