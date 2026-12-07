import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '@/context/AppContext';
import {
  Card,
  PrimaryButton,
  ProgressBar,
  Screen,
  SectionTitle,
  StatBox,
} from '@/components/ui';
import { colors, font, radii } from '@/theme';
import {
  cefrInfo,
  consistency,
  daysLeftToDeadline,
  isTodayPassed,
  levelInfo,
  passedDays,
  streakAtRisk,
  todayRecord,
  totalMinutes,
} from '@/lib/engine';
import { formatRuDate } from '@/lib/dates';
import { tap } from '@/lib/feedback';

const pluralDays = (n: number): string => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'день подряд';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня подряд';
  return 'дней подряд';
};

export default function HomeScreen() {
  const router = useRouter();
  const { state, todayTopic } = useApp();

  if (!state.profile) return <Redirect href="/onboarding" />;
  if (state.lockUntil) return <Redirect href="/locked" />;

  const profile = state.profile;
  const record = todayRecord(state);
  const passedToday = isTodayPassed(state);
  const level = levelInfo(state.xp);
  const cefr = cefrInfo(state);
  const daysLeft = daysLeftToDeadline(state);
  const risk = streakAtRisk(state);
  const consistencyPct = Math.round(consistency(state) * 100);
  const days = passedDays(state);
  const nextLifeIn = state.lives < 3 ? 7 - (state.streak % 7) : 0;

  const startSession = () => {
    tap();
    router.push('/session');
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.hello}>ПРИВЕТ, {profile.name.toUpperCase()}</Text>
          <Text style={styles.title}>StudyLock</Text>
        </View>
        <View style={styles.levelPill}>
          <Text style={styles.levelLabel}>LVL</Text>
          <Text style={styles.levelValue}>{level.level}</Text>
        </View>
      </View>

      <View style={styles.goalRow}>
        <Text style={styles.goalText}>🎯 {profile.goal}</Text>
        <Text style={styles.goalText}>⏳ {daysLeft} дн.</Text>
      </View>

      <Card tone="accent" style={styles.streakCard}>
        <View style={styles.streakTop}>
          <Text style={styles.cardLabel}>ТЕКУЩИЙ СТРИК</Text>
          <Text style={styles.lives}>
            {'❤️'.repeat(state.lives)}
            {'🖤'.repeat(Math.max(0, 3 - state.lives))}
          </Text>
        </View>
        <View style={styles.streakMain}>
          <Text style={styles.streakNumber}>{state.streak}</Text>
          <View style={styles.streakSide}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakCaption}>{pluralDays(state.streak)}</Text>
            <Text style={styles.streakBest}>лучший: {state.bestStreak}</Text>
          </View>
        </View>
        {state.lives < 3 ? (
          <View style={styles.lifeHint}>
            <Text style={styles.lifeHintText}>
              Ещё {nextLifeIn} {nextLifeIn === 1 ? 'день' : 'дн.'} — и +1 жизнь за серию из 7 дней
            </Text>
          </View>
        ) : (
          <Text style={styles.lifeHintText}>3 жизни в запасе. Не трать их зря.</Text>
        )}
      </Card>

      <View style={styles.statsRow}>
        <StatBox label="Дней" value={`${days}`} hint="засчитано" />
        <StatBox label="Минуты" value={`${totalMinutes(state)}`} hint="практики" />
        <StatBox label="CEFR" value={cefr.code} hint="уровень" accent={colors.accent} />
      </View>

      <SectionTitle right={<Text style={styles.topicLevel}>{todayTopic.level}</Text>}>
        Задание дня
      </SectionTitle>

      <Card style={styles.todayCard}>
        <View style={styles.topicRow}>
          <Text style={styles.topicEmoji}>{todayTopic.emoji}</Text>
          <View style={styles.topicText}>
            <Text style={styles.topicTitle}>{todayTopic.title}</Text>
            <Text style={styles.topicDesc}>{todayTopic.description}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>⏱ {profile.dailyMinutes} мин</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>💬 5 ответов</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>🎯 тест 4/5</Text>
        </View>

        {passedToday ? (
          <View style={styles.doneBox}>
            <Text style={styles.doneTitle}>✅ День засчитан</Text>
            <Text style={styles.doneText}>
              {record?.minutes ?? profile.dailyMinutes} мин · тест {record?.quizScore ?? 0}/
              {record?.quizTotal ?? 5} · +{record?.xp ?? 0} XP
            </Text>
            <Text style={styles.doneSub}>Возвращайся завтра — стрик продолжается.</Text>
          </View>
        ) : (
          <>
            {record && !record.passed ? (
              <View style={styles.failBox}>
                <Text style={styles.failText}>
                  Прошлая попытка: {record.quizScore}/{record.quizTotal} — не засчитано. Нужна новая
                  сессия.
                </Text>
              </View>
            ) : null}
            <PrimaryButton
              label={record && !record.passed ? 'Начать сессию заново' : 'Начать сессию'}
              icon="▶"
              onPress={startSession}
            />
          </>
        )}
      </Card>

      {!passedToday ? (
        <Card tone={risk ? 'danger' : 'default'} style={styles.riskCard}>
          <Text style={styles.riskTitle}>{risk ? '🔥 Стрик под угрозой' : '⏳ Сегодня ещё не засчитано'}</Text>
          <Text style={styles.riskText}>
            {risk
              ? 'День почти закончился. 20 минут + тест — и жизнь сохранена.'
              : 'Пока день не закрыт, стрик не растёт. Сессия занимает около 25 минут.'}
          </Text>
        </Card>
      ) : null}

      <SectionTitle>Прогресс к цели</SectionTitle>
      <Card>
        <View style={styles.cefrRow}>
          <Text style={styles.cefrCode}>{cefr.code}</Text>
          <View style={styles.cefrText}>
            <Text style={styles.cefrLabel}>{cefr.label}</Text>
            <Text style={styles.cefrHint}>Цель: {profile.goal} к {formatRuDate(profile.deadline)}</Text>
          </View>
        </View>
        <ProgressBar value={cefr.pct} />
        <View style={styles.levelRow}>
          <Text style={styles.levelInfo}>LVL {level.level}</Text>
          <Text style={styles.levelInfo}>
            {level.inLevel}/{level.need} XP
          </Text>
        </View>
        <ProgressBar value={level.pct} color={colors.violet} height={8} />
        <View style={styles.progressStats}>
          <Text style={styles.progressText}>Регулярность {consistencyPct}%</Text>
          <Text style={styles.progressText}>До дедлайна {daysLeft} дн.</Text>
        </View>
      </Card>

      <SectionTitle>Слова дня</SectionTitle>
      <View style={styles.wordsRow}>
        {todayTopic.vocabulary.slice(0, 3).map((word) => (
          <View key={word.en} style={styles.wordChip}>
            <Text style={styles.wordEn}>{word.en}</Text>
            <Text style={styles.wordRu}>{word.ru}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: {
    flex: 1,
  },
  hello: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    color: colors.text,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1.2,
    marginTop: 2,
  },
  levelPill: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.violetDark,
    borderWidth: 1,
    borderColor: '#3D356B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelLabel: {
    color: colors.violet,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  levelValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 24,
  },
  goalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: -4,
  },
  goalText: {
    color: colors.muted,
    fontSize: font.small,
    fontWeight: '700',
  },
  streakCard: {
    paddingVertical: 20,
  },
  streakTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLabel: {
    color: colors.accent,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  lives: {
    fontSize: 15,
    letterSpacing: 1,
  },
  streakMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  streakNumber: {
    color: colors.text,
    fontSize: 76,
    fontWeight: '900',
    letterSpacing: -3,
    lineHeight: 82,
  },
  streakSide: {
    gap: 2,
  },
  streakEmoji: {
    fontSize: 28,
  },
  streakCaption: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '700',
  },
  streakBest: {
    color: colors.muted,
    fontSize: font.tiny,
  },
  lifeHint: {
    backgroundColor: colors.accentDark,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  lifeHintText: {
    color: '#9BC46F',
    fontSize: font.tiny,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  topicLevel: {
    color: colors.accent,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1,
  },
  todayCard: {
    gap: 14,
  },
  topicRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  topicEmoji: {
    fontSize: 38,
  },
  topicText: {
    flex: 1,
    gap: 3,
  },
  topicTitle: {
    color: colors.text,
    fontSize: font.h3,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  topicDesc: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  metaText: {
    color: colors.muted,
    fontSize: font.small,
    fontWeight: '600',
  },
  metaDot: {
    color: colors.faint,
    fontSize: font.small,
  },
  doneBox: {
    backgroundColor: '#122317',
    borderWidth: 1,
    borderColor: '#285334',
    borderRadius: radii.md,
    padding: 14,
    gap: 4,
  },
  doneTitle: {
    color: colors.green,
    fontSize: font.body,
    fontWeight: '800',
  },
  doneText: {
    color: colors.text,
    fontSize: font.small,
    fontWeight: '600',
  },
  doneSub: {
    color: colors.muted,
    fontSize: font.tiny,
  },
  failBox: {
    backgroundColor: colors.dangerDark,
    borderRadius: radii.sm,
    padding: 10,
  },
  failText: {
    color: '#FFB3B3',
    fontSize: font.small,
    lineHeight: 18,
  },
  riskCard: {
    paddingVertical: 14,
    gap: 4,
  },
  riskTitle: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '800',
  },
  riskText: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 19,
  },
  cefrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cefrCode: {
    color: colors.accent,
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -1,
  },
  cefrText: {
    flex: 1,
    gap: 2,
  },
  cefrLabel: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '700',
  },
  cefrHint: {
    color: colors.muted,
    fontSize: font.tiny,
  },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  levelInfo: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '700',
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  progressText: {
    color: colors.faint,
    fontSize: font.tiny,
  },
  wordsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  wordChip: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  wordEn: {
    color: colors.accent,
    fontSize: font.small,
    fontWeight: '800',
  },
  wordRu: {
    color: colors.muted,
    fontSize: font.tiny,
    lineHeight: 15,
  },
});
