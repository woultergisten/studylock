import type {
  BadgeDef,
  CompleteInput,
  CompleteOutcome,
  DayRecord,
  PersistedState,
  Profile,
  Topic,
} from '@/types';
import {
  addDays,
  dayKey,
  diffDays,
  parseDayKey,
  startOfDay,
  todayKey,
} from '@/lib/dates';
import { topicById, topics } from '@/data/topics';

export const LOCK_DURATION_MS = 24 * 60 * 60 * 1000;
export const MAX_LIVES = 3;
export const XP_PER_LEVEL = 200;
export const PASS_RATIO = 0.8;

export function createInitialState(profile: Profile | null = null, now = new Date()): PersistedState {
  return {
    version: 1,
    profile,
    placement: null,
    streak: 0,
    bestStreak: 0,
    lives: MAX_LIVES,
    xp: 0,
    lockUntil: null,
    lastPassedDay: null,
    lastCheckedDay: profile ? dayKey(addDays(now, -1)) : null,
    startedDay: profile ? dayKey(now) : null,
    days: {},
    missedDays: [],
    topicStats: {},
    badges: [],
    partnerAlerts: [],
  };
}

export const BADGES: (BadgeDef & { check: (state: PersistedState) => boolean })[] = [
  {
    id: 'first',
    emoji: '🌱',
    title: 'Первый шаг',
    desc: 'Заверши первую учебную сессию',
    check: (state) => passedDays(state) >= 1,
  },
  {
    id: 'streak3',
    emoji: '🔥',
    title: 'Разогрев',
    desc: '3 дня подряд',
    check: (state) => state.bestStreak >= 3,
  },
  {
    id: 'streak7',
    emoji: '⚡',
    title: 'Неделя силы',
    desc: '7 дней подряд',
    check: (state) => state.bestStreak >= 7,
  },
  {
    id: 'streak30',
    emoji: '👑',
    title: 'Железная воля',
    desc: '30 дней подряд',
    check: (state) => state.bestStreak >= 30,
  },
  {
    id: 'perfect',
    emoji: '🎯',
    title: 'Идеально',
    desc: 'Ответь на 5/5 в проверке',
    check: (state) => Object.values(state.days).some((day) => day.passed && day.quizScore >= 5),
  },
  {
    id: 'xp500',
    emoji: '💎',
    title: '500 XP',
    desc: 'Накопи 500 XP',
    check: (state) => state.xp >= 500,
  },
  {
    id: 'xp2000',
    emoji: '🏆',
    title: '2000 XP',
    desc: 'Накопи 2000 XP',
    check: (state) => state.xp >= 2000,
  },
  {
    id: 'minutes300',
    emoji: '⏱️',
    title: '5 часов',
    desc: '300 минут практики',
    check: (state) => totalMinutes(state) >= 300,
  },
  {
    id: 'early',
    emoji: '🌅',
    title: 'Ранняя птица',
    desc: 'Заверши сессию до 9:00',
    check: (state) =>
      Object.values(state.days).some(
        (day) => day.passed && new Date(day.completedAt).getHours() < 9,
      ),
  },
];

export function passedDays(state: PersistedState): number {
  return Object.values(state.days).filter((day) => day.passed).length;
}

export function totalMinutes(state: PersistedState): number {
  return Object.values(state.days).reduce((sum, day) => sum + day.minutes, 0);
}

export function averageScore(state: PersistedState): number {
  const records = Object.values(state.days).filter((day) => day.quizTotal > 0);
  if (records.length === 0) return 0;
  return records.reduce((sum, day) => sum + day.quizScore / day.quizTotal, 0) / records.length;
}

export function levelInfo(xp: number): { level: number; inLevel: number; need: number; pct: number } {
  const safeXp = Math.max(0, xp);
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const inLevel = safeXp % XP_PER_LEVEL;
  return { level, inLevel, need: XP_PER_LEVEL, pct: inLevel / XP_PER_LEVEL };
}

export function cefrInfo(state: PersistedState): { code: string; label: string; pct: number } {
  if (state.placement) {
    const info = {
      A1: ['Начальный уровень', 0.1],
      A2: ['Базовый уровень', 0.25],
      B1: ['Средний уровень', 0.5],
      B2: ['Выше среднего', 0.75],
      C1: ['Продвинутый уровень', 0.95],
    } as const;
    const [label, pct] = info[state.placement.level];
    return { code: state.placement.level, label, pct };
  }
  const passed = passedDays(state);
  const score = averageScore(state);
  const accurate = score >= 0.8;
  if (passed < 3) return { code: 'A2', label: 'Начальный уровень', pct: 0.15 };
  if (passed < 7 || !accurate) return { code: 'A2+', label: 'Уверенный старт', pct: 0.3 };
  if (passed < 15) return { code: 'B1', label: 'Средний уровень', pct: 0.48 };
  if (passed < 27) return { code: 'B1+', label: 'Выше среднего', pct: 0.62 };
  if (passed < 45) return { code: 'B2', label: 'Уровень IELTS 6.0–6.5', pct: 0.78 };
  if (passed < 70) return { code: 'B2+', label: 'Уверенный B2', pct: 0.9 };
  return { code: 'C1', label: 'Продвинутый уровень', pct: 1 };
}

export function todayRecord(state: PersistedState, now = new Date()): DayRecord | undefined {
  return state.days[dayKey(now)];
}

export function isTodayPassed(state: PersistedState, now = new Date()): boolean {
  return Boolean(todayRecord(state, now)?.passed);
}

export function isLockActive(state: PersistedState, now = new Date()): boolean {
  return state.lockUntil !== null && state.lockUntil > now.getTime();
}

export function topicStatsFor(state: PersistedState, topicId: string): { attempts: number; correct: number; pct: number } {
  const stats = state.topicStats[topicId];
  if (!stats || stats.attempts === 0) return { attempts: 0, correct: 0, pct: 0 };
  return { ...stats, pct: stats.correct / stats.attempts };
}

export function weakTopics(state: PersistedState): { topic: Topic; attempts: number; pct: number }[] {
  return topics
    .map((topic) => {
      const stats = topicStatsFor(state, topic.id);
      return { topic, attempts: stats.attempts, pct: stats.pct };
    })
    .filter((item) => item.attempts >= 5 && item.pct < 0.75)
    .sort((a, b) => a.pct - b.pct);
}

export function buildPartnerAlert(profile: Profile): string {
  return [
    `⚠️ StudyLock: у ${profile.name} пропущен учебный день и потеряны все 3 жизни.`,
    `Приложение заблокировано на 24 часа.`,
    `Помоги вернуться в режим: ${profile.dailyMinutes} минут английского в день.`,
  ].join(' ');
}

export type ReconcileResult = {
  state: PersistedState;
  changed: boolean;
  becameLocked: boolean;
  lockExpired: boolean;
};

export function reconcile(state: PersistedState, now = new Date()): ReconcileResult {
  const nowMs = now.getTime();
  const today = dayKey(now);
  const yesterday = dayKey(addDays(startOfDay(now), -1));

  if (state.lockUntil !== null) {
    if (state.lockUntil > nowMs) {
      return { state, changed: false, becameLocked: false, lockExpired: false };
    }
    const unlocked: PersistedState = {
      ...state,
      lockUntil: null,
      lives: Math.max(1, state.lives),
      lastCheckedDay: today,
    };
    return { state: unlocked, changed: true, becameLocked: false, lockExpired: true };
  }

  if (!state.profile) {
    return { state, changed: false, becameLocked: false, lockExpired: false };
  }

  const anchorKey = state.lastCheckedDay ?? yesterday;
  const anchor = parseDayKey(anchorKey);
  if (anchor >= startOfDay(now)) {
    return { state, changed: false, becameLocked: false, lockExpired: false };
  }

  let lives = state.lives;
  let streak = state.streak;
  let lockUntil: number | null = state.lockUntil;
  let becameLocked = false;
  const missedDays = [...state.missedDays];
  const partnerAlerts = [...state.partnerAlerts];

  let cursor = addDays(anchor, 1);
  while (cursor <= parseDayKey(yesterday)) {
    const key = dayKey(cursor);
    if (!state.days[key]?.passed) {
      lives = Math.max(0, lives - 1);
      streak = 0;
      missedDays.push(key);
      if (lives === 0) {
        lockUntil = nowMs + LOCK_DURATION_MS;
        becameLocked = true;
        partnerAlerts.push({ at: nowMs, text: buildPartnerAlert(state.profile) });
        break;
      }
    }
    cursor = addDays(cursor, 1);
  }

  const next: PersistedState = {
    ...state,
    lives,
    streak,
    lockUntil,
    lastCheckedDay: yesterday,
    missedDays: missedDays.slice(-180),
    partnerAlerts: partnerAlerts.slice(-20),
  };

  return {
    state: next,
    changed: next.lastCheckedDay !== state.lastCheckedDay || lives !== state.lives || streak !== state.streak || becameLocked,
    becameLocked,
    lockExpired: false,
  };
}

export function completeDay(state: PersistedState, input: CompleteInput): CompleteOutcome {
  const at = input.at ?? new Date();
  const date = dayKey(at);
  const existing = state.days[date];

  if (existing?.passed) {
    return {
      state,
      passed: true,
      alreadyPassed: true,
      xpEarned: 0,
      streak: state.streak,
      lives: state.lives,
      newBadges: [],
    };
  }

  const passed = input.quizTotal > 0 && input.quizScore / input.quizTotal >= PASS_RATIO;
  const yesterday = dayKey(addDays(startOfDay(at), -1));
  const previousStreak = state.streak;
  const streak = passed
    ? state.lastPassedDay === date
      ? state.streak
      : state.lastPassedDay === yesterday
        ? state.streak + 1
        : 1
    : state.streak;

  const xpEarned = passed ? 50 + input.quizScore * 10 + Math.min(30, previousStreak * 2) : 0;
  const lives = passed && streak > 0 && streak % 7 === 0
    ? Math.min(MAX_LIVES, state.lives + 1)
    : state.lives;

  const record: DayRecord = {
    date,
    topicId: input.topicId,
    minutes: (existing?.minutes ?? 0) + Math.max(0, Math.round(input.minutes)),
    answers: Math.max(existing?.answers ?? 0, input.answers),
    quizScore: input.quizScore,
    quizTotal: input.quizTotal,
    passed,
    xp: (existing?.xp ?? 0) + xpEarned,
    completedAt: at.toISOString(),
  };

  const previousStats = state.topicStats[input.topicId] ?? { attempts: 0, correct: 0 };
  const next: PersistedState = {
    ...state,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    lives,
    xp: state.xp + xpEarned,
    lastPassedDay: passed ? date : state.lastPassedDay,
    days: { ...state.days, [date]: record },
    topicStats: {
      ...state.topicStats,
      [input.topicId]: {
        attempts: previousStats.attempts + input.quizTotal,
        correct: previousStats.correct + input.quizScore,
      },
    },
    badges: [...state.badges],
  };

  const newBadges: BadgeDef[] = [];
  for (const badge of BADGES) {
    if (!next.badges.includes(badge.id) && badge.check(next)) {
      next.badges.push(badge.id);
      newBadges.push({ id: badge.id, emoji: badge.emoji, title: badge.title, desc: badge.desc });
    }
  }

  return {
    state: next,
    passed,
    alreadyPassed: false,
    xpEarned,
    streak,
    lives,
    newBadges,
  };
}

export function streakAtRisk(state: PersistedState, now = new Date()): boolean {
  return !isTodayPassed(state, now) && now.getHours() >= 19 && state.lives > 0;
}

export function daysSinceStart(state: PersistedState, now = new Date()): number {
  if (!state.startedDay) return 0;
  return Math.max(0, diffDays(parseDayKey(state.startedDay), now) + 1);
}

export function consistency(state: PersistedState, now = new Date()): number {
  const days = daysSinceStart(state, now);
  if (days <= 0) return 0;
  return Math.min(1, passedDays(state) / days);
}

export function daysLeftToDeadline(state: PersistedState, now = new Date()): number {
  if (!state.profile) return 0;
  return Math.max(0, diffDays(startOfDay(now), parseDayKey(state.profile.deadline)));
}

export function recentDays(state: PersistedState, count: number, now = new Date()): DayRecord[] {
  const result: DayRecord[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = dayKey(addDays(startOfDay(now), -i));
    const day = state.days[key];
    if (day) {
      result.push(day);
    } else {
      result.push({
        date: key,
        topicId: '',
        minutes: 0,
        answers: 0,
        quizScore: 0,
        quizTotal: 0,
        passed: false,
        xp: 0,
        completedAt: '',
      });
    }
  }
  return result;
}

export { topicById, todayKey };
