import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { PersistedState } from '@/types';
import {
  averageScore,
  cefrInfo,
  consistency,
  levelInfo,
  passedDays,
  totalMinutes,
  weakTopics,
} from '@/lib/engine';
import { formatRuDateFull, formatMinutes } from '@/lib/dates';
import { topicById } from '@/data/topics';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildReportHtml(state: PersistedState): string {
  const profile = state.profile;
  if (!profile) throw new Error('Профиль ещё не создан');

  const level = levelInfo(state.xp);
  const cefr = cefrInfo(state);
  const days = passedDays(state);
  const minutes = totalMinutes(state);
  const accuracy = Math.round(averageScore(state) * 100);
  const weak = weakTopics(state);

  const lastDays = Object.values(state.days)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 14);

  const rows = lastDays
    .map((day) => {
      const topic = topicById(day.topicId);
      return `<tr>
        <td>${formatRuDateFull(day.date)}</td>
        <td>${topic.emoji} ${escapeHtml(topic.title)}</td>
        <td>${day.minutes} мин</td>
        <td>${day.quizScore}/${day.quizTotal}</td>
        <td class="${day.passed ? 'ok' : 'fail'}">${day.passed ? 'засчитано' : 'не засчитано'}</td>
      </tr>`;
    })
    .join('');

  const weakRows = weak.length
    ? weak
        .map(
          (item) =>
            `<li>${item.topic.emoji} ${escapeHtml(item.topic.title)} — ${Math.round(item.pct * 100)}% верных ответов</li>`,
        )
        .join('')
    : '<li>Слабых тем не выявлено. Отличная работа!</li>';

  const missedRows = state.missedDays
    .slice(-10)
    .reverse()
    .map((date) => `<li>${formatRuDateFull(date)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #17202e; margin: 0; padding: 34px; }
  h1 { font-size: 26px; margin: 0; letter-spacing: -0.5px; }
  .sub { color: #68758b; margin: 6px 0 22px; font-size: 13px; }
  .badge { display: inline-block; background: #eafbd4; color: #2f5d09; border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 700; }
  .grid { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0; }
  .stat { width: 30%; border: 1px solid #e3e8f0; border-radius: 14px; padding: 12px; }
  .stat b { display: block; font-size: 20px; }
  .stat span { color: #68758b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; }
  h2 { font-size: 16px; margin: 24px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #edf0f5; }
  th { color: #68758b; font-size: 10px; text-transform: uppercase; }
  .ok { color: #257a45; font-weight: 700; }
  .fail { color: #b43a3a; font-weight: 700; }
  ul { padding-left: 18px; font-size: 13px; line-height: 1.7; }
  .note { margin-top: 26px; border-top: 1px solid #e3e8f0; padding-top: 12px; color: #68758b; font-size: 11px; line-height: 1.6; }
  .commitment { background: #f7f9fc; border-radius: 12px; padding: 12px 14px; font-size: 12px; line-height: 1.6; }
</style>
</head>
<body>
  <h1>StudyLock · отчёт об учёбе</h1>
  <div class="sub">Сформирован ${formatRuDateFull(new Date())} для ${escapeHtml(profile.name)}</div>
  <div class="badge">${cefr.code} · ${escapeHtml(cefr.label)}</div>

  <div class="grid">
    <div class="stat"><b>${state.streak} 🔥</b><span>текущий стрик</span></div>
    <div class="stat"><b>${state.bestStreak}</b><span>лучший стрик</span></div>
    <div class="stat"><b>${state.lives}/3</b><span>жизни</span></div>
    <div class="stat"><b>${days}</b><span>учебных дней</span></div>
    <div class="stat"><b>${formatMinutes(minutes)}</b><span>всего практики</span></div>
    <div class="stat"><b>${accuracy}%</b><span>средний результат</span></div>
    <div class="stat"><b>${state.xp} XP</b><span>уровень ${level.level}</span></div>
    <div class="stat"><b>${Math.round(consistency(state) * 100)}%</b><span>регулярность</span></div>
    <div class="stat"><b>${profile.dailyMinutes} мин</b><span>дневная норма</span></div>
  </div>

  <h2>Цель</h2>
  <p style="font-size:13px;margin:6px 0">${escapeHtml(profile.goal)} · дедлайн ${formatRuDateFull(profile.deadline)}</p>
  <div class="commitment">${escapeHtml(profile.commitment)}</div>

  <h2>Последние сессии</h2>
  <table>
    <thead><tr><th>Дата</th><th>Тема</th><th>Время</th><th>Тест</th><th>Статус</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">Пока нет завершённых сессий.</td></tr>'}</tbody>
  </table>

  <h2>Слабые темы</h2>
  <ul>${weakRows}</ul>

  <h2>Пропущенные дни</h2>
  <ul>${missedRows || '<li>Пропусков нет.</li>'}</ul>

  <h2>Партнёру по учёбе</h2>
  <p style="font-size:13px;line-height:1.6">
    ${escapeHtml(profile.partnerName || 'Партнёр')}, пожалуйста, поддержите ${escapeHtml(profile.name)}:
    цель — ${escapeHtml(profile.goal)} к ${formatRuDateFull(profile.deadline)}. Важна не идеальность,
    а ежедневный контакт с английским.
  </p>

  <div class="note">
    Как считается прогресс: учебный день засчитывается только после ${profile.dailyMinutes} минут
    активной сессии, пяти ответов в чате и результата не ниже 4/5 в проверке. Стрик растёт только
    за засчитанные дни. При пропуске дня списывается жизнь; при 0 жизней приложение блокируется на 24 часа.
    Данные хранятся локально на устройстве ученика.
  </div>
</body>
</html>`;
}

export async function exportProgressPdf(state: PersistedState): Promise<string | null> {
  const html = buildReportHtml(state);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return null;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Отчёт StudyLock для родителя или партнёра',
      UTI: 'com.adobe.pdf',
    });
  }
  return uri;
}
