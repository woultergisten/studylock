export type QuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type Topic = {
  id: string;
  title: string;
  emoji: string;
  level: 'A2' | 'B1' | 'B2';
  description: string;
  vocabulary: { en: string; ru: string }[];
  tutorQuestions: string[];
  quiz: QuizQuestion[];
};

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type PlacementResult = {
  level: CefrLevel;
  score: number;
  total: number;
  grammar: number;
  vocabulary: number;
  reading: number;
  completedAt: string;
};

export type AiConfig = {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
};

export type Profile = {
  name: string;
  goal: string;
  deadline: string;
  dailyMinutes: number;
  reminderTimes: [string, string, string];
  partnerName: string;
  partnerContact: string;
  commitment: string;
  createdAt: string;
  ai: AiConfig;
};

export type DayRecord = {
  date: string;
  topicId: string;
  minutes: number;
  answers: number;
  quizScore: number;
  quizTotal: number;
  passed: boolean;
  xp: number;
  completedAt: string;
};

export type TopicStats = {
  attempts: number;
  correct: number;
};

export type PartnerAlert = {
  at: number;
  text: string;
};

export type PersistedState = {
  version: 1;
  profile: Profile | null;
  placement: PlacementResult | null;
  streak: number;
  bestStreak: number;
  lives: number;
  xp: number;
  lockUntil: number | null;
  lastPassedDay: string | null;
  lastCheckedDay: string | null;
  startedDay: string | null;
  days: Record<string, DayRecord>;
  missedDays: string[];
  topicStats: Record<string, TopicStats>;
  badges: string[];
  partnerAlerts: PartnerAlert[];
};

export type StagedSession = {
  topicId: string;
  minutes: number;
  answers: number;
  startedAt: number;
};

export type LessonMessage = {
  id: string;
  role: 'tutor' | 'user';
  text: string;
};

export type LessonDraft = {
  topicId: string;
  activeSec: number;
  answered: number;
  questions: string[];
  messages: LessonMessage[];
  savedAt: number;
};

export type CompleteInput = {
  topicId: string;
  minutes: number;
  answers: number;
  quizScore: number;
  quizTotal: number;
  at?: Date;
};

export type BadgeDef = {
  id: string;
  emoji: string;
  title: string;
  desc: string;
};

export type CompleteOutcome = {
  state: PersistedState;
  passed: boolean;
  alreadyPassed: boolean;
  xpEarned: number;
  streak: number;
  lives: number;
  newBadges: BadgeDef[];
};
