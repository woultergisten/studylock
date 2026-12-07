import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useApp } from '@/context/AppContext';
import {
  BADGES,
  averageScore,
  cefrInfo,
  levelInfo,
  passedDays,
  totalMinutes,
  weakTopics,
} from '@/lib/engine';
import { dayKey, formatMinutes, lastNDays, weekdayShort } from '@/lib/dates';
import { Card, PrimaryButton, ProgressBar, Screen, SectionTitle, StatBox, TopBar } from '@/components/ui';
import { colors, font, radii } from '@/theme';
import { exportProgressPdf } from '@/lib/exportReport';

export default function StatsScreen() {
  const { state } = useApp();
  const [exporting, setExporting] = useState(false);

  if (!state.profile) return <Redirect href="/onboarding" />;
  if (state.lockUntil) return <Redirect href="/locked" />;

  const profile = state.profile;
  const level = levelInfo(state.xp);
  const cefr = cefrInfo(state);
  const days = passedDays(state);
  const minutes = totalMinutes(state);
  const accuracy = Math.round(averageScore(state) * 100);
  const weak = weakTopics(state);
  const chartDays = lastNDays(7);
  const maxMinutes = Math.max(
    profile.dailyMinutes,
    ...chartDays.map((date) => state.days[dayKey(date)]?.minutes ?? 0),
    1,
  );

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportProgressPdf(state);
    } catch {
      Alert.alert('Не удалось создать PDF', 'Проверь доступ к файлам и попробуй ещё раз.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Статистика" subtitle="Твой прогресс без иллюзий" />

      <View style={styles.summaryRow}>
        <StatBox label="Минуты" value={`${minutes}`} hint="всего" />
        <StatBox label="Дни" value={`${days}`} hint="засчитано" />
        <StatBox label="Стрик" value={`${state.streak}🔥`} hint="сейчас" />
      </View>
      <View style={styles.summaryRow}>
        <StatBox label="Точность" value={`${accuracy}%`} hint="тесты" accent={colors.green} />
        <StatBox label="XP" value={`${state.xp}`} hint={`LVL ${level.level}`} accent={colors.violet} />
        <StatBox label="Лучший" value={`${state.bestStreak}`} hint="стрик" accent={colors.gold} />
      </View>

      <SectionTitle right={<Text style={styles.sectionHint}>7 дней</Text>}>Минуты практики</SectionTitle>
      <Card style={styles.chartCard}>
        <View style={styles.chart}>
          {chartDays.map((date) => {
            const key = dayKey(date);
            const record = state.days[key];
            const minutesToday = record?.minutes ?? 0;
            const ratio = minutesToday / maxMinutes;
            const height = minutesToday > 0 ? Math.max(6, Math.round(92 * ratio)) : 4;
            const isToday = key === dayKey(new Date());
            return (
              <View key={key} style={styles.barColumn}>
                <Text style={styles.barValue}>{minutesToday > 0 ? minutesToday : ''}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height,
                        backgroundColor: record?.passed
                          ? colors.accent
                          : minutesToday > 0
                            ? colors.gold
                            : colors.border,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.barLabel, isToday && styles.barLabelToday]}>
                  {weekdayShort(date)}
                </Text>
                <Text style={[styles.barDate, isToday && styles.barLabelToday]}>
                  {date.getDate()}
                </Text>
              </View>
            );
          })}
        </View>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
            <Text style={styles.legendText}>засчитано</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.gold }]} />
            <Text style={styles.legendText}>попытка без зачёта</Text>
          </View>
        </View>
      </Card>

      <SectionTitle>Уровень</SectionTitle>
      <Card tone="violet">
        <View style={styles.cefrRow}>
          <Text style={styles.cefrCode}>{cefr.code}</Text>
          <View style={styles.cefrText}>
            <Text style={styles.cefrLabel}>{cefr.label}</Text>
            <Text style={styles.cefrHint}>Оценка по дням, точности и XP. Не официальный тест.</Text>
          </View>
        </View>
        <ProgressBar value={cefr.pct} color={colors.violet} />
        <View style={styles.levelRow}>
          <Text style={styles.levelText}>LVL {level.level}</Text>
          <Text style={styles.levelText}>
            {level.inLevel}/{level.need} XP до следующего
          </Text>
        </View>
        <ProgressBar value={level.pct} height={8} />
      </Card>

      <SectionTitle right={<Text style={styles.sectionHint}>{weak.length}</Text>}>Слабые темы</SectionTitle>
      <Card style={styles.weakCard}>
        {weak.length === 0 ? (
          <Text style={styles.emptyText}>
            Пока слабых тем нет. Пройди больше проверок — статистика станет точнее.
          </Text>
        ) : (
          weak.map((item) => (
            <View key={item.topic.id} style={styles.weakRow}>
              <Text style={styles.weakEmoji}>{item.topic.emoji}</Text>
              <View style={styles.weakText}>
                <Text style={styles.weakTitle}>{item.topic.title}</Text>
                <ProgressBar value={item.pct} height={6} color={colors.danger} />
              </View>
              <Text style={styles.weakPct}>{Math.round(item.pct * 100)}%</Text>
            </View>
          ))
        )}
      </Card>

      <SectionTitle right={<Text style={styles.sectionHint}>{state.badges.length}/{BADGES.length}</Text>}>
        Бейджи
      </SectionTitle>
      <View style={styles.badgeGrid}>
        {BADGES.map((badge) => {
          const unlocked = state.badges.includes(badge.id);
          return (
            <View key={badge.id} style={[styles.badge, !unlocked && styles.badgeLocked]}>
              <Text style={styles.badgeEmoji}>{unlocked ? badge.emoji : '🔒'}</Text>
              <Text style={styles.badgeTitle}>{badge.title}</Text>
              <Text style={styles.badgeDesc}>{badge.desc}</Text>
            </View>
          );
        })}
      </View>

      <SectionTitle>Экспорт</SectionTitle>
      <Card>
        <Text style={styles.exportText}>
          PDF для родителя или партнёра: стрик, минуты, точность, слабые темы и последние сессии.
        </Text>
        <PrimaryButton
          label="Экспортировать прогресс в PDF"
          icon="📄"
          variant="ghost"
          loading={exporting}
          onPress={() => void exportPdf()}
        />
      </Card>

      <Text style={styles.footer}>
        Всего практики: {formatMinutes(minutes)} · пропущено дней: {state.missedDays.length}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    gap: 9,
  },
  sectionHint: {
    color: colors.faint,
    fontSize: font.tiny,
    fontWeight: '700',
  },
  chartCard: {
    gap: 16,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 6,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  barValue: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    height: 13,
  },
  barTrack: {
    width: '100%',
    height: 96,
    justifyContent: 'flex-end',
    backgroundColor: colors.bgSoft,
    borderRadius: 7,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  barLabelToday: {
    color: colors.accent,
  },
  barDate: {
    color: colors.faint,
    fontSize: 9,
  },
  legend: {
    flexDirection: 'row',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: colors.faint,
    fontSize: font.tiny,
  },
  cefrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cefrCode: {
    color: colors.accent,
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1,
  },
  cefrText: {
    flex: 1,
    gap: 3,
  },
  cefrLabel: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '700',
  },
  cefrHint: {
    color: colors.muted,
    fontSize: font.tiny,
    lineHeight: 15,
  },
  levelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  levelText: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '700',
  },
  weakCard: {
    gap: 12,
  },
  weakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  weakEmoji: {
    fontSize: 22,
  },
  weakText: {
    flex: 1,
    gap: 6,
  },
  weakTitle: {
    color: colors.text,
    fontSize: font.small,
    fontWeight: '700',
  },
  weakPct: {
    color: colors.danger,
    fontSize: font.small,
    fontWeight: '800',
    width: 40,
    textAlign: 'right',
  },
  emptyText: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 20,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    width: '31.5%',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 4,
    minHeight: 106,
  },
  badgeLocked: {
    opacity: 0.38,
  },
  badgeEmoji: {
    fontSize: 22,
  },
  badgeTitle: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 14,
  },
  badgeDesc: {
    color: colors.muted,
    fontSize: 9,
    lineHeight: 12,
  },
  exportText: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 19,
  },
  footer: {
    color: colors.faint,
    fontSize: font.tiny,
    textAlign: 'center',
    lineHeight: 16,
  },
});
