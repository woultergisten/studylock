import assert from 'node:assert/strict';
import {
  completeDay,
  createInitialState,
  isTodayPassed,
  reconcile,
  todayRecord,
} from '../src/lib/engine';
import { addDays, dayKey, parseDayKey } from '../src/lib/dates';
import { topicForDay, topics } from '../src/data/topics';
import { buildQuiz } from '../src/lib/quiz';
import { placementLevel } from '../src/data/placement';
import type { Profile } from '../src/types';

const profile: Profile = {
  name: 'Тест',
  goal: 'IELTS 6.5',
  deadline: '2027-06-01',
  dailyMinutes: 20,
  reminderTimes: ['16:00', '18:00', '20:00'],
  partnerName: 'Мама',
  partnerContact: '',
  commitment: 'Я обязуюсь заниматься английским каждый день и не обманывать себя.',
  createdAt: '2026-01-01T10:00:00.000Z',
  ai: { enabled: false, baseUrl: '', apiKey: '', model: 'llama3.1' },
};

let checks = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    checks += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}`);
    throw error;
  }
}

const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour, 0, 0, 0);

console.log('StudyLock logic self-test');

check('initial state keeps 3 lives and sets check anchor to yesterday', () => {
  const state = createInitialState(profile, at(2026, 1, 1));
  assert.equal(state.lives, 3);
  assert.equal(state.streak, 0);
  assert.equal(state.lastCheckedDay, dayKey(addDays(at(2026, 1, 1), -1)));
  assert.equal(state.startedDay, '2026-01-01');
});

check('passing a day with 5/5 grows streak and XP', () => {
  const state = createInitialState(profile, at(2026, 1, 1));
  const outcome = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 5,
    quizTotal: 5,
    at: at(2026, 1, 1),
  });
  assert.equal(outcome.passed, true);
  assert.equal(outcome.streak, 1);
  assert.equal(outcome.state.bestStreak, 1);
  assert.ok(outcome.xpEarned >= 100);
  assert.equal(outcome.newBadges.some((badge) => badge.id === 'first'), true);
  assert.equal(isTodayPassed(outcome.state, at(2026, 1, 1)), true);
});

check('completed work passes early and keeps 8 actual minutes', () => {
  const state = createInitialState(profile, at(2026, 1, 1));
  const outcome = completeDay(state, {
    topicId: 'school',
    minutes: 8,
    answers: 5,
    quizScore: 4,
    quizTotal: 5,
    at: at(2026, 1, 1),
  });
  assert.equal(outcome.passed, true);
  assert.equal(outcome.state.days['2026-01-01']?.minutes, 8);
  assert.equal(outcome.state.days['2026-01-01']?.answers, 5);
});

check('failed quiz is recorded but does not grow streak or XP', () => {
  const state = createInitialState(profile, at(2026, 1, 1));
  const outcome = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 3,
    quizTotal: 5,
    at: at(2026, 1, 1),
  });
  assert.equal(outcome.passed, false);
  assert.equal(outcome.streak, 0);
  assert.equal(outcome.xpEarned, 0);
  assert.equal(outcome.state.xp, 0);
  assert.equal(isTodayPassed(outcome.state, at(2026, 1, 1)), false);
  assert.equal(todayRecord(outcome.state, at(2026, 1, 1))?.minutes, 20);
});

check('a passed yesterday is not punished', () => {
  let state = createInitialState(profile, at(2026, 1, 1));
  state = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 5,
    quizTotal: 5,
    at: at(2026, 1, 1),
  }).state;
  const result = reconcile(state, at(2026, 1, 2, 9));
  assert.equal(result.state.lives, 3);
  assert.equal(result.state.streak, 1);
  assert.equal(result.becameLocked, false);
});

check('missing one day costs a life and resets streak', () => {
  let state = createInitialState(profile, at(2026, 1, 1));
  state = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 5,
    quizTotal: 5,
    at: at(2026, 1, 1),
  }).state;
  // No session on Jan 2; open the app on Jan 3.
  const result = reconcile(state, at(2026, 1, 3, 9));
  assert.equal(result.state.lives, 2);
  assert.equal(result.state.streak, 0);
  assert.ok(result.state.missedDays.includes('2026-01-02'));
  assert.equal(result.becameLocked, false);
});

check('three missed days lock the app for 24h', () => {
  let state = createInitialState(profile, at(2026, 1, 1));
  state = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 5,
    quizTotal: 5,
    at: at(2026, 1, 1),
  }).state;
  const result = reconcile(state, at(2026, 1, 5, 9));
  assert.equal(result.becameLocked, true);
  assert.equal(result.state.lives, 0);
  assert.equal(result.state.lockUntil, at(2026, 1, 6, 9).getTime());
  assert.ok(result.state.partnerAlerts.length >= 1);
});

check('lock expires with one life restored', () => {
  let state = createInitialState(profile, at(2026, 1, 1));
  state = completeDay(state, {
    topicId: 'school',
    minutes: 20,
    answers: 5,
    quizScore: 5,
    quizTotal: 5,
    at: at(2026, 1, 1),
  }).state;
  const locked = reconcile(state, at(2026, 1, 5, 9)).state;
  const unlocked = reconcile(locked, at(2026, 1, 6, 10));
  assert.equal(unlocked.lockExpired, true);
  assert.equal(unlocked.state.lockUntil, null);
  assert.equal(unlocked.state.lives, 1);
});

check('seven-day streak restores a life', () => {
  let state = { ...createInitialState(profile, at(2026, 1, 1)), lives: 2 };
  for (let day = 1; day <= 7; day += 1) {
    state = completeDay(state, {
      topicId: 'school',
      minutes: 20,
      answers: 5,
      quizScore: 5,
      quizTotal: 5,
      at: at(2026, 1, day),
    }).state;
  }
  assert.equal(state.streak, 7);
  assert.equal(state.lives, 3);
});

check('day topic rotates deterministically every 8 days', () => {
  const start = '2026-01-01';
  const first = topicForDay(start, parseDayKey(start));
  const same = topicForDay(start, parseDayKey(dayKey(addDays(parseDayKey(start), topics.length))));
  assert.equal(first.id, same.id);
});

check('quiz builds 5 questions with the correct option preserved', () => {
  for (let run = 0; run < 25; run += 1) {
    const prepared = buildQuiz(topics[0], 5);
    assert.equal(prepared.length, 5);
    assert.equal(new Set(prepared.map((question) => question.id)).size, 5);
    for (const question of prepared) {
      const source = topics[0].quiz.find((item) => item.id === question.id);
      assert.ok(source);
      assert.equal(question.options[question.correctIndex], source.options[source.correctIndex]);
      assert.equal(question.options.length, 4);
    }
  }
});

check('placement score maps to CEFR bands', () => {
  assert.equal(placementLevel(0), 'A1');
  assert.equal(placementLevel(6), 'A2');
  assert.equal(placementLevel(10), 'B1');
  assert.equal(placementLevel(14), 'B2');
  assert.equal(placementLevel(18), 'C1');
});

console.log(`\n${checks} checks passed.`);
