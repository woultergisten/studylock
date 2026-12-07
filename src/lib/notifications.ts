import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  AndroidImportance,
  IosAuthorizationStatus,
  SchedulableTriggerInputTypes,
} from 'expo-notifications';
import type { Profile } from '@/types';
import { isValidTime, timeParts } from '@/lib/dates';

export const STUDY_CHANNEL = 'study';
export const LAST_CHANCE_TIME = '21:45';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(STUDY_CHANNEL, {
    name: 'StudyLock',
    description: 'Напоминания об ежедневной сессии',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 180, 250],
    lightColor: '#B8F26A',
  });
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const settings = await Notifications.getPermissionsAsync();
  return (
    settings.granted ||
    settings.ios?.status === IosAuthorizationStatus.PROVISIONAL ||
    settings.ios?.status === IosAuthorizationStatus.EPHEMERAL
  );
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureChannel();
  if (await hasNotificationPermission()) return true;
  const settings = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return (
    settings.granted ||
    settings.ios?.status === IosAuthorizationStatus.PROVISIONAL
  );
}

const REMINDER_TEXTS = [
  { title: '📚 Пора на английский', body: '20 минут сегодня — и стрик жив.' },
  { title: '🔥 Стрик под угрозой', body: 'Ты ещё не занимался. Одна сессия спасёт день.' },
  { title: '⏳ День почти закончился', body: 'Остался один шаг: открыть StudyLock.' },
];

export async function scheduleReminders(profile: Profile): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();

    for (let i = 0; i < profile.reminderTimes.length; i += 1) {
      const value = profile.reminderTimes[i];
      if (!isValidTime(value)) continue;
      const { hour, minute } = timeParts(value);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: REMINDER_TEXTS[i]?.title ?? '📚 Время английского',
          body: `${profile.dailyMinutes} минут английского. Не теряй стрик.`,
          data: { url: '/' },
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: STUDY_CHANNEL,
        },
      });
    }

    const { hour, minute } = timeParts(LAST_CHANCE_TIME);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🚨 Последний шанс',
        body: 'Если не начать сейчас, потеряешь жизнь. Ты справишься!',
        data: { url: '/' },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: STUDY_CHANNEL,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore cancellation errors on reset.
  }
}

export async function sendLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (!(await hasNotificationPermission())) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: null,
    });
  } catch {
    // Notifications must never crash the study flow.
  }
}

export async function notifyLocked(profile: Profile): Promise<void> {
  await sendLocalNotification(
    '🔒 StudyLock заблокирован',
    `${profile.name}, все 3 жизни потеряны. Приложение откроется через 24 часа.`,
    { url: '/locked' },
  );
}

export async function sendTestNotification(): Promise<void> {
  await sendLocalNotification(
    '🔔 Уведомления работают',
    'StudyLock напомнит о сессии и о последнем шансе.',
  );
}
