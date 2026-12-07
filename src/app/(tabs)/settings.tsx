import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useApp } from '@/context/AppContext';
import {
  Bullet,
  Card,
  Chip,
  Field,
  Label,
  PrimaryButton,
  Screen,
  SectionTitle,
  TopBar,
} from '@/components/ui';
import { colors, font } from '@/theme';
import {
  addMonths,
  dayKey,
  formatRuDate,
  isValidTime,
  parseDayKey,
} from '@/lib/dates';
import {
  ensureNotificationPermission,
  hasNotificationPermission,
  scheduleReminders,
  sendTestNotification,
} from '@/lib/notifications';
import { exportProgressPdf } from '@/lib/exportReport';
import { tap } from '@/lib/feedback';

const GOALS = ['IELTS 6.5', 'IELTS 7.0', 'ЕГЭ 80+', 'Свободный английский'];
const MINUTES = [15, 20, 30, 45];

export default function SettingsScreen() {
  const router = useRouter();
  const { state, updateProfile, clearPlacement, resetAll } = useApp();
  const profile = state.profile;

  const [name, setName] = useState(profile?.name ?? '');
  const [goal, setGoal] = useState(profile?.goal ?? GOALS[0]);
  const [deadline, setDeadline] = useState(profile?.deadline ?? dayKey(new Date()));
  const [dailyMinutes, setDailyMinutes] = useState(profile?.dailyMinutes ?? 20);
  const [times, setTimes] = useState<[string, string, string]>(
    profile?.reminderTimes ?? ['16:00', '18:00', '20:00'],
  );
  const [partnerName, setPartnerName] = useState(profile?.partnerName ?? '');
  const [partnerContact, setPartnerContact] = useState(profile?.partnerContact ?? '');
  const [commitment, setCommitment] = useState(profile?.commitment ?? '');
  const [aiEnabled, setAiEnabled] = useState(profile?.ai?.enabled ?? false);
  const [aiBaseUrl, setAiBaseUrl] = useState(profile?.ai?.baseUrl ?? '');
  const [aiModel, setAiModel] = useState(profile?.ai?.model ?? 'llama3.1');
  const [aiKey, setAiKey] = useState(profile?.ai?.apiKey ?? '');
  const [notifStatus, setNotifStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    void hasNotificationPermission()
      .then((granted) => setNotifStatus(granted ? 'granted' : 'denied'))
      .catch(() => setNotifStatus('denied'));
  }, []);

  if (!profile) return <Redirect href="/onboarding" />;
  if (state.lockUntil) return <Redirect href="/locked" />;

  const setTime = (index: number, value: string) => {
    setTimes((current) => {
      const next = [...current] as [string, string, string];
      next[index] = value;
      return next;
    });
  };

  const save = () => {
    if (name.trim().length < 2) {
      Alert.alert('Проверь имя', 'Имя должно быть хотя бы из двух букв.');
      return;
    }
    if (!times.every(isValidTime)) {
      Alert.alert('Проверь время', 'Время нужно в формате ЧЧ:ММ.');
      return;
    }
    if (partnerName.trim().length < 2) {
      Alert.alert('Проверь партнёра', 'Укажи имя партнёра по учёбе.');
      return;
    }
    if (commitment.trim().length < 20) {
      Alert.alert('Проверь договор', 'Договор слишком короткий.');
      return;
    }
    updateProfile({
      name: name.trim(),
      goal,
      deadline,
      dailyMinutes,
      reminderTimes: times,
      partnerName: partnerName.trim(),
      partnerContact: partnerContact.trim(),
      commitment: commitment.trim(),
      ai: {
        enabled: aiEnabled,
        baseUrl: aiBaseUrl.trim(),
        model: aiModel.trim(),
        apiKey: aiKey.trim(),
      },
    });
    Alert.alert('Сохранено', 'Настройки и расписание напоминаний обновлены.');
  };

  const enableNotifications = async () => {
    const granted = await ensureNotificationPermission();
    setNotifStatus(granted ? 'granted' : 'denied');
    if (granted) {
      const ok = await scheduleReminders({ ...profile, reminderTimes: times });
      Alert.alert(
        ok ? 'Уведомления включены' : 'Не удалось запланировать',
        ok ? '3 напоминания + «последний шанс» в 21:45.' : 'Попробуй ещё раз позже.',
      );
    } else {
      Alert.alert('Разрешение не выдано', 'Включи уведомления в настройках телефона.');
    }
  };

  const testNotification = async () => {
    const granted = await ensureNotificationPermission();
    setNotifStatus(granted ? 'granted' : 'denied');
    if (!granted) {
      Alert.alert('Нет разрешения', 'Сначала разреши уведомления.');
      return;
    }
    await sendTestNotification();
    Alert.alert('Отправлено', 'Тестовое уведомление появится через пару секунд.');
  };

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportProgressPdf(state);
    } catch {
      Alert.alert('Не удалось создать PDF', 'Попробуй ещё раз.');
    } finally {
      setExporting(false);
    }
  };

  const confirmReset = () => {
    Alert.alert(
      'Сбросить весь прогресс?',
      'Стрик, XP, бейджи, статистика и профиль будут удалены. Это необратимо.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Сбросить',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await resetAll();
              router.replace('/onboarding');
            })();
          },
        },
      ],
    );
  };

  const retakePlacement = () => {
    Alert.alert(
      'Пройти входной тест заново?',
      'Стрик, XP и история занятий сохранятся. Изменятся только оценка уровня и сложность следующих заданий.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Пройти тест',
          onPress: () => {
            clearPlacement();
            router.replace('/placement');
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <TopBar title="Настройки" subtitle="Профиль, напоминания и данные" />

      <SectionTitle>Профиль</SectionTitle>
      <Card>
        <Label>Имя</Label>
        <Field value={name} onChangeText={setName} placeholder="Имя" maxLength={24} />
        <Label>Цель</Label>
        <View style={styles.chips}>
          {GOALS.map((item) => (
            <Chip key={item} label={item} active={goal === item} onPress={() => setGoal(item)} />
          ))}
        </View>
        <View style={styles.deadlineRow}>
          <View style={styles.deadlineText}>
            <Label>Дедлайн</Label>
            <Text style={styles.deadlineValue}>{formatRuDate(deadline)}</Text>
          </View>
          <PrimaryButton
            label="+1 мес."
            variant="ghost"
            onPress={() => {
              tap();
              setDeadline(dayKey(addMonths(parseDayKey(deadline), 1)));
            }}
            style={styles.extendButton}
          />
        </View>
        <Label>Ежедневная норма</Label>
        <View style={styles.chips}>
          {MINUTES.map((item) => (
            <Chip
              key={item}
              label={`${item} мин`}
              active={dailyMinutes === item}
              onPress={() => setDailyMinutes(item)}
            />
          ))}
        </View>
      </Card>

      <SectionTitle>Напоминания</SectionTitle>
      <Card>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: notifStatus === 'granted' ? colors.green : colors.gold },
            ]}
          />
          <Text style={styles.statusText}>
            {notifStatus === 'granted'
              ? 'Уведомления разрешены'
              : notifStatus === 'denied'
                ? 'Уведомления не разрешены'
                : 'Проверяем разрешение…'}
          </Text>
        </View>
        <Text style={styles.hint}>
          Три ежедневных напоминания и «последний шанс» в 21:45. Время можно менять.
        </Text>
        <View style={styles.timesRow}>
          {times.map((time, index) => (
            <View key={index} style={styles.timeBlock}>
              <Label>№{index + 1}</Label>
              <Field
                value={time}
                onChangeText={(value) => setTime(index, value)}
                placeholder="16:00"
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                textAlign="center"
              />
            </View>
          ))}
        </View>
        <PrimaryButton label="Включить / обновить уведомления" variant="ghost" onPress={() => void enableNotifications()} />
        <PrimaryButton label="Проверить уведомление" variant="ghost" onPress={() => void testNotification()} />
      </Card>

      <SectionTitle>Партнёр и ставка</SectionTitle>
      <Card>
        <Label>Партнёр по учёбе</Label>
        <Field value={partnerName} onChangeText={setPartnerName} placeholder="Имя" maxLength={40} />
        <Field
          value={partnerContact}
          onChangeText={setPartnerContact}
          placeholder="Телефон или @telegram"
          maxLength={60}
          autoCapitalize="none"
        />
        <Label>Договор</Label>
        <Field
          value={commitment}
          onChangeText={setCommitment}
          multiline
          maxLength={320}
          style={styles.commitment}
        />
        <Text style={styles.hint}>
          При 0 жизней StudyLock блокируется на 24 часа и готовит сообщение партнёру. Отправка — через
          системное меню «Поделиться».
        </Text>
      </Card>

      <SectionTitle>ИИ-репетитор</SectionTitle>
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.switchTitle}>Подключить внешний API</Text>
            <Text style={styles.hint}>
              По умолчанию работает офлайн-репетитор. Внешний OpenAI-совместимый API даёт более
              живую обратную связь.
            </Text>
          </View>
          <Switch
            value={aiEnabled}
            onValueChange={setAiEnabled}
            trackColor={{ false: colors.border, true: '#3D5C1F' }}
            thumbColor={aiEnabled ? colors.accent : colors.muted}
          />
        </View>
        {aiEnabled ? (
          <>
            <Label>Base URL</Label>
            <Field
              value={aiBaseUrl}
              onChangeText={setAiBaseUrl}
              placeholder="http://192.168.1.10:11434/v1"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Label>Модель</Label>
            <Field
              value={aiModel}
              onChangeText={setAiModel}
              placeholder="llama3.1"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Label>API-ключ (необязательно)</Label>
            <Field
              value={aiKey}
              onChangeText={setAiKey}
              placeholder="sk-…"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.hint}>
              Ключ хранится локально в AsyncStorage. Вопросы сессии задаёт приложение; ИИ
              комментирует ответы и мягко исправляет ошибки. Если API недоступен, включается
              офлайн-режим.
            </Text>
          </>
        ) : null}
      </Card>

      <PrimaryButton label="Сохранить настройки" onPress={save} style={styles.saveButton} />

      <SectionTitle>Данные</SectionTitle>
      <Card>
        <Bullet>Профиль, стрик и статистика хранятся только на этом устройстве.</Bullet>
        <Bullet>PDF-отчёт можно отправить родителю или партнёру.</Bullet>
        <Bullet tone="danger">Сброс удаляет весь прогресс без возможности восстановления.</Bullet>
        <PrimaryButton
          label="Экспорт в PDF"
          icon="📄"
          variant="ghost"
          loading={exporting}
          onPress={() => void exportPdf()}
        />
        <PrimaryButton label="Пройти тест уровня заново" variant="ghost" onPress={retakePlacement} />
        <PrimaryButton label="Сбросить прогресс" variant="danger" onPress={confirmReset} />
      </Card>

      <Text style={styles.footer}>
        StudyLock 1.0 · commitment device для ежедневного английского{'\n'}
        Напоминания: {times.map((time) => (isValidTime(time) ? time : '—')).join(' · ')} + 21:45
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  deadlineText: {
    gap: 4,
    flex: 1,
  },
  deadlineValue: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '700',
  },
  extendButton: {
    minHeight: 42,
    paddingHorizontal: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusText: {
    color: colors.text,
    fontSize: font.small,
    fontWeight: '700',
  },
  hint: {
    color: colors.faint,
    fontSize: font.tiny,
    lineHeight: 16,
  },
  timesRow: {
    flexDirection: 'row',
    gap: 9,
  },
  timeBlock: {
    flex: 1,
    gap: 5,
  },
  commitment: {
    minHeight: 94,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 4,
  },
  switchTitle: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '700',
  },
  saveButton: {
    marginTop: 4,
  },
  footer: {
    color: colors.faint,
    fontSize: font.tiny,
    textAlign: 'center',
    lineHeight: 17,
  },
});
