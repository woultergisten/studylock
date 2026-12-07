import { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useApp } from '@/context/AppContext';
import { buildPartnerAlert } from '@/lib/engine';
import { formatDateTime } from '@/lib/dates';
import { PrimaryButton, Screen } from '@/components/ui';
import { colors, font, radii } from '@/theme';
import { tap } from '@/lib/feedback';

function countdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(
    seconds,
  ).padStart(2, '0')}`;
}

export default function LockedScreen() {
  const router = useRouter();
  const { state, refresh } = useApp();
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!state.lockUntil) {
      router.replace('/');
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.lockUntil, router]);

  useEffect(() => {
    if (state.lockUntil && state.lockUntil <= now) {
      refresh();
    }
  }, [now, state.lockUntil, refresh]);

  if (!state.profile) return <Redirect href="/onboarding" />;
  if (!state.lockUntil) return <Redirect href="/(tabs)" />;

  const profile = state.profile;
  const remaining = Math.max(0, state.lockUntil - now);
  const latestAlert = state.partnerAlerts[state.partnerAlerts.length - 1];

  const shareAlert = async () => {
    tap();
    const text = latestAlert?.text ?? buildPartnerAlert(profile);
    try {
      await Share.share({
        message: `${profile.partnerName}, ${text}${profile.partnerContact ? `\nКонтакт: ${profile.partnerContact}` : ''}`,
      });
    } catch {
      Alert.alert('Не удалось открыть меню', 'Попробуй ещё раз или напиши партнёру вручную.');
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.lockCircle}>
        <Text style={styles.lockEmoji}>🔒</Text>
      </View>
      <Text style={styles.title}>StudyLock закрыт</Text>
      <Text style={styles.lead}>
        Все 3 жизни потеряны из-за пропущенных дней. Это не наказание, а защита от слабой минуты.
      </Text>

      <View style={styles.timerCard}>
        <Text style={styles.timerLabel}>ДО РАЗБЛОКИРОВКИ</Text>
        <Text style={styles.timer}>{countdown(remaining)}</Text>
        <Text style={styles.timerHint}>
          Откроется {formatDateTime(state.lockUntil)}
        </Text>
      </View>

      <View style={styles.livesRow}>
        <Text style={styles.lives}>🖤🖤🖤</Text>
        <Text style={styles.livesText}>0 / 3 жизней</Text>
      </View>

      <View style={styles.rules}>
        <Text style={styles.rulesTitle}>ЧТО ДАЛЬШЕ</Text>
        <Text style={styles.rule}>1. Отдохни от телефона. 24 часа — это не навсегда.</Text>
        <Text style={styles.rule}>2. После разблокировки вернётся 1 жизнь — не трать её.</Text>
        <Text style={styles.rule}>3. Один день = одна сессия {profile.dailyMinutes} минут + тест 4/5.</Text>
        <Text style={styles.rule}>4. Серия из 7 засчитанных дней возвращает +1 жизнь.</Text>
      </View>

      <View style={styles.partnerCard}>
        <Text style={styles.partnerLabel}>ПАРТНЁР ПО УЧЁБЕ</Text>
        <Text style={styles.partnerName}>{profile.partnerName}</Text>
        {profile.partnerContact ? (
          <Text style={styles.partnerContact}>{profile.partnerContact}</Text>
        ) : null}
        <Text style={styles.partnerText}>
          Сообщение о блокировке уже сформировано. Отправь его, чтобы партнёр помог вернуться в
          режим.
        </Text>
        <PrimaryButton label="Отправить сообщение партнёру" icon="➤" onPress={() => void shareAlert()} />
      </View>

      <Text style={styles.footer}>
        Блокировка закончится автоматически. Не пытайся менять время на телефоне — это не решит
        проблему, а только запутает прогресс.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingBottom: 40,
  },
  lockCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.dangerDark,
    borderWidth: 1,
    borderColor: '#5C252C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  lockEmoji: {
    fontSize: 48,
  },
  title: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    textAlign: 'center',
  },
  lead: {
    color: colors.muted,
    fontSize: font.body,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 330,
  },
  timerCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  timerLabel: {
    color: colors.danger,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  timer: {
    color: colors.text,
    fontSize: 46,
    fontWeight: '900',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  timerHint: {
    color: colors.muted,
    fontSize: font.tiny,
  },
  livesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  lives: {
    fontSize: 18,
    letterSpacing: 2,
  },
  livesText: {
    color: colors.danger,
    fontSize: font.small,
    fontWeight: '800',
  },
  rules: {
    width: '100%',
    backgroundColor: colors.bgSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  rulesTitle: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  rule: {
    color: colors.text,
    fontSize: font.small,
    lineHeight: 19,
  },
  partnerCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  partnerLabel: {
    color: colors.gold,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  partnerName: {
    color: colors.text,
    fontSize: font.h3,
    fontWeight: '800',
  },
  partnerContact: {
    color: colors.muted,
    fontSize: font.small,
  },
  partnerText: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 19,
  },
  footer: {
    color: colors.faint,
    fontSize: font.tiny,
    lineHeight: 16,
    textAlign: 'center',
    maxWidth: 330,
  },
});
