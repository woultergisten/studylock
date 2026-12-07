import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useApp } from '@/context/AppContext';
import { LoadingView } from '@/components/Loading';
import { Bullet, Card, Chip, Field, Label, PrimaryButton, Screen } from '@/components/ui';
import { colors, font } from '@/theme';
import { addMonths, dayKey, formatRuDate, isValidTime } from '@/lib/dates';
import { ensureNotificationPermission } from '@/lib/notifications';
import { tap } from '@/lib/feedback';
import type { Profile } from '@/types';

const GOALS = ['IELTS 6.5', 'IELTS 7.0', 'ЕГЭ 80+', 'Свободный английский'];
const MONTHS = [3, 6, 9, 12];
const MINUTES = [15, 20, 30, 45];
const PRESETS: { label: string; times: [string, string, string] }[] = [
  { label: 'После школы', times: ['16:00', '18:00', '20:00'] },
  { label: 'Вечером', times: ['17:00', '19:00', '21:00'] },
  { label: 'Рано', times: ['07:30', '15:00', '19:00'] },
];

const DEFAULT_COMMITMENT =
  'Я обязуюсь заниматься английским каждый день. Если пропущу день, я теряю жизнь. Если жизни закончатся, StudyLock закроется на 24 часа — и об этом узнает мой партнёр по учёбе.';

type Form = {
  name: string;
  goal: string;
  months: number;
  dailyMinutes: number;
  reminderTimes: [string, string, string];
  partnerName: string;
  partnerContact: string;
  commitment: string;
};

export default function OnboardingScreen() {
  const router = useRouter();
  const { hydrated, state, completeOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Form>({
    name: '',
    goal: GOALS[0],
    months: 6,
    dailyMinutes: 20,
    reminderTimes: ['16:00', '18:00', '20:00'],
    partnerName: '',
    partnerContact: '',
    commitment: DEFAULT_COMMITMENT,
  });

  if (!hydrated) return <LoadingView />;
  if (state.profile) return <Redirect href="/(tabs)" />;

  const deadline = dayKey(addMonths(new Date(), form.months));
  const patch = (value: Partial<Form>) => {
    setForm((current) => ({ ...current, ...value }));
    setError('');
  };

  const setTime = (index: number, value: string) => {
    setForm((current) => {
      const next = [...current.reminderTimes] as [string, string, string];
      next[index] = value;
      return { ...current, reminderTimes: next };
    });
    setError('');
  };

  const validate = (): boolean => {
    if (step === 0 && form.name.trim().length < 2) {
      setError('Напиши имя — так приложение будет обращаться к тебе.');
      return false;
    }
    if (step === 2 && !form.reminderTimes.every(isValidTime)) {
      setError('Время нужно в формате ЧЧ:ММ, например 16:00.');
      return false;
    }
    if (step === 3 && form.partnerName.trim().length < 2) {
      setError('Укажи партнёра по учёбе — родителя, друга или наставника.');
      return false;
    }
    if (step === 3 && form.commitment.trim().length < 20) {
      setError('Договор слишком короткий. Оставь хотя бы одно предложение.');
      return false;
    }
    return true;
  };

  const next = () => {
    if (!validate()) return;
    tap();
    if (step < 3) {
      setStep(step + 1);
      setError('');
      return;
    }
    void finish();
  };

  const finish = async () => {
    setSaving(true);
    try {
      const profile: Profile = {
        name: form.name.trim(),
        goal: form.goal,
        deadline,
        dailyMinutes: form.dailyMinutes,
        reminderTimes: form.reminderTimes,
        partnerName: form.partnerName.trim(),
        partnerContact: form.partnerContact.trim(),
        commitment: form.commitment.trim(),
        createdAt: new Date().toISOString(),
        ai: { enabled: false, baseUrl: '', apiKey: '', model: 'llama3.1' },
      };
      const granted = await ensureNotificationPermission();
      await completeOnboarding(profile);
      if (!granted) {
        Alert.alert(
          'Уведомления выключены',
          'Напоминания не будут приходить. Включить их можно позже в настройках телефона.',
        );
      }
      router.replace('/placement');
    } catch {
      setError('Не удалось сохранить профиль. Попробуй ещё раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.stepLabel}>ШАГ {step + 1} ИЗ 4</Text>
          <View style={styles.dots}>
            {[0, 1, 2, 3].map((index) => (
              <View key={index} style={[styles.dot, index <= step && styles.dotActive]} />
            ))}
          </View>
        </View>

        {step === 0 ? (
          <>
            <Text style={styles.title}>Ставим цель</Text>
            <Text style={styles.lead}>Конкретная цель и дедлайн работают лучше, чем «когда-нибудь».</Text>

            <Label>Как тебя зовут?</Label>
            <Field
              value={form.name}
              onChangeText={(value) => patch({ name: value })}
              placeholder="Имя"
              autoCapitalize="words"
              maxLength={24}
              returnKeyType="done"
            />

            <Label>Цель по английскому</Label>
            <View style={styles.chips}>
              {GOALS.map((goal) => (
                <Chip
                  key={goal}
                  label={goal}
                  active={form.goal === goal}
                  onPress={() => patch({ goal })}
                />
              ))}
            </View>

            <Label>Дедлайн</Label>
            <View style={styles.chips}>
              {MONTHS.map((months) => (
                <Chip
                  key={months}
                  label={`${months} мес.`}
                  active={form.months === months}
                  onPress={() => patch({ months })}
                />
              ))}
            </View>
            <Text style={styles.hint}>Цель к {formatRuDate(deadline)}. Дату можно изменить позже.</Text>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Text style={styles.title}>Твоя норма</Text>
            <Text style={styles.lead}>
              Каждый день — одна сессия. Нельзя закрыть день, пока не выполнено задание.
            </Text>

            <View style={styles.chips}>
              {MINUTES.map((minutes) => (
                <Chip
                  key={minutes}
                  label={`${minutes} мин`}
                  active={form.dailyMinutes === minutes}
                  onPress={() => patch({ dailyMinutes: minutes })}
                />
              ))}
            </View>

            <Card tone="accent">
              <Text style={styles.cardLabel}>ПОЧЕМУ 20 МИНУТ?</Text>
              <Bullet tone="accent">Достаточно, чтобы включиться, но легко начать.</Bullet>
              <Bullet>Каждый день лучше, чем 2 часа раз в неделю.</Bullet>
              <Bullet>Таймер идёт только при открытом экране — без фоновых уловок.</Bullet>
            </Card>

            <Text style={styles.hint}>
              Сессия = {form.dailyMinutes} минут активного времени + 5 ответов в чате + тест 4/5.
            </Text>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={styles.title}>Напоминания</Text>
            <Text style={styles.lead}>
              Три напоминания и «последний шанс» в 21:45. Время можно настроить под свой день.
            </Text>

            <Label>Быстрый пресет</Label>
            <View style={styles.chips}>
              {PRESETS.map((preset) => (
                <Chip
                  key={preset.label}
                  label={preset.label}
                  active={form.reminderTimes.join('|') === preset.times.join('|')}
                  onPress={() => patch({ reminderTimes: preset.times })}
                />
              ))}
            </View>

            <View style={styles.timesRow}>
              {form.reminderTimes.map((time, index) => (
                <View key={index} style={styles.timeBlock}>
                  <Label>№{index + 1}</Label>
                  <Field
                    value={time}
                    onChangeText={(value) => setTime(index, value)}
                    placeholder="16:00"
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                    textAlign="center"
                    style={styles.timeInput}
                  />
                </View>
              ))}
            </View>

            <Card>
              <Text style={styles.cardLabel}>КАК ЭТО РАБОТАЕТ</Text>
              <Bullet>Напоминания приходят каждый день в выбранное время.</Bullet>
              <Bullet>В 21:45 — предупреждение «последний шанс».</Bullet>
              <Bullet tone="danger">Пропуск дня = минус жизнь. Три пропуска = блокировка на 24 часа.</Bullet>
            </Card>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={styles.title}>Ставка и партнёр</Text>
            <Text style={styles.lead}>
              Честность важнее идеальности. Партнёр получит отчёт, если жизни закончатся.
            </Text>

            <Label>Партнёр по учёбе</Label>
            <Field
              value={form.partnerName}
              onChangeText={(value) => patch({ partnerName: value })}
              placeholder="Мама, папа, друг или наставник"
              autoCapitalize="words"
              maxLength={40}
            />
            <Field
              value={form.partnerContact}
              onChangeText={(value) => patch({ partnerContact: value })}
              placeholder="Телефон или @telegram (необязательно)"
              autoCapitalize="none"
              maxLength={60}
            />

            <Label>Твой договор</Label>
            <Field
              value={form.commitment}
              onChangeText={(value) => patch({ commitment: value })}
              multiline
              maxLength={320}
              style={styles.commitment}
            />

            <Card tone="violet">
              <Text style={styles.cardLabel}>ИТОГО</Text>
              <Text style={styles.summaryLine}>🎯 {form.goal} к {formatRuDate(deadline)}</Text>
              <Text style={styles.summaryLine}>⏱ {form.dailyMinutes} минут каждый день</Text>
              <Text style={styles.summaryLine}>🔔 {form.reminderTimes.join(' · ')} + 21:45</Text>
              <Text style={styles.summaryLine}>🤝 {form.partnerName || 'партнёр не указан'}</Text>
            </Card>

            <Text style={styles.hint}>
              Данные хранятся локально на телефоне. Экспорт PDF и сообщение партнёру — через системное
              меню «Поделиться».
            </Text>
          </>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.navRow}>
          {step > 0 ? (
            <PrimaryButton
              label="Назад"
              variant="ghost"
              onPress={() => {
                tap();
                setStep(step - 1);
                setError('');
              }}
              style={styles.backButton}
            />
          ) : null}
          <PrimaryButton
            label={step === 3 ? 'Закрепить и начать' : 'Далее'}
            onPress={next}
            loading={saving}
            style={styles.nextButton}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 28,
  },
  flex: {
    flex: 1,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  stepLabel: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 22,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotActive: {
    backgroundColor: colors.accent,
  },
  title: {
    color: colors.text,
    fontSize: font.h1,
    fontWeight: '900',
    letterSpacing: -1,
  },
  lead: {
    color: colors.muted,
    fontSize: font.body,
    lineHeight: 22,
    marginTop: -6,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hint: {
    color: colors.faint,
    fontSize: font.small,
    lineHeight: 19,
  },
  cardLabel: {
    color: colors.accent,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.3,
    marginBottom: 2,
  },
  timesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeBlock: {
    flex: 1,
    gap: 6,
  },
  timeInput: {
    fontSize: 18,
    fontWeight: '800',
  },
  commitment: {
    minHeight: 110,
    textAlignVertical: 'top',
    lineHeight: 21,
  },
  summaryLine: {
    color: colors.text,
    fontSize: font.body,
    lineHeight: 24,
  },
  error: {
    color: colors.danger,
    fontSize: font.small,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  backButton: {
    flex: 0.45,
  },
  nextButton: {
    flex: 1,
  },
  flexText: {
    flex: 1,
  },
});
