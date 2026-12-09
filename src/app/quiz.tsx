import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, usePreventRemove, useRouter } from 'expo-router';
import { useApp } from '@/context/AppContext';
import { PrimaryButton, ProgressBar, Screen, TopBar } from '@/components/ui';
import { colors, font, radii } from '@/theme';
import { topicById } from '@/data/topics';
import { buildQuiz } from '@/lib/quiz';
import { failure, success, tap } from '@/lib/feedback';
import type { BadgeDef } from '@/types';

type QuizResult = {
  score: number;
  total: number;
  passed: boolean;
  xpEarned: number;
  streak: number;
  lives: number;
  newBadges: BadgeDef[];
  alreadyPassed: boolean;
};

export default function QuizScreen() {
  const router = useRouter();
  const { state, staged, completeSession, clearStaged, discardDraft } = useApp();
  const topic = topicById(staged?.topicId);

  const [questions] = useState(() => (staged ? buildQuiz(topic, 5) : []));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [allowLeave, setAllowLeave] = useState(false);

  usePreventRemove(!allowLeave, ({ repeat }) => {
    Alert.alert('Проверка ещё не завершена', 'Можно вернуться позже: выполненный урок и фактическое время сохранятся.', [
      { text: 'Продолжить проверку', style: 'cancel' },
      {
        text: 'Сохранить и выйти',
        onPress: () => {
          clearStaged();
          setAllowLeave(true);
          repeat();
        },
      },
      {
        text: 'Завершить без зачёта',
        style: 'destructive',
        onPress: () => {
          clearStaged();
          discardDraft();
          setAllowLeave(true);
          repeat();
        },
      },
    ]);
  });

  if (!state.profile) return <Redirect href="/onboarding" />;
  if (state.lockUntil) return <Redirect href="/locked" />;
  if (!staged && !result) return <Redirect href="/(tabs)" />;
  if (questions.length === 0 && !result) return <Redirect href="/(tabs)" />;

  const current = questions[index];

  const finalize = (finalScore: number) => {
    const outcome = completeSession(finalScore, questions.length);
    discardDraft();
    setScore(finalScore);
    setAllowLeave(true);
    if (!outcome) {
      setResult({
        score: finalScore,
        total: questions.length,
        passed: finalScore >= 4,
        xpEarned: 0,
        streak: state.streak,
        lives: state.lives,
        newBadges: [],
        alreadyPassed: false,
      });
      return;
    }
    setResult({
      score: finalScore,
      total: questions.length,
      passed: outcome.passed,
      xpEarned: outcome.xpEarned,
      streak: outcome.streak,
      lives: outcome.lives,
      newBadges: outcome.newBadges,
      alreadyPassed: outcome.alreadyPassed,
    });
    if (outcome.passed) success();
    else failure();
  };

  const choose = (optionIndex: number) => {
    if (selected !== null || result) return;
    setSelected(optionIndex);
    tap();
    const isCorrect = optionIndex === current.correctIndex;
    const nextScore = score + (isCorrect ? 1 : 0);
    setTimeout(() => {
      if (index >= questions.length - 1) {
        finalize(nextScore);
      } else {
        setScore(nextScore);
        setIndex(index + 1);
        setSelected(null);
      }
    }, 260);
  };

  if (result) {
    const passed = result.passed && result.score / result.total >= 0.8;
    return (
      <Screen contentStyle={styles.resultContent}>
        <View style={[styles.resultEmoji, passed ? styles.resultEmojiPass : styles.resultEmojiFail]}>
          <Text style={styles.resultEmojiText}>{passed ? '🏆' : '💔'}</Text>
        </View>
        <Text style={styles.resultTitle}>{passed ? 'День засчитан!' : 'Не засчитано'}</Text>
        <Text style={styles.resultScore}>
          {result.score} / {result.total}
        </Text>
        <Text style={styles.resultLead}>
          {passed
            ? result.alreadyPassed
              ? 'Этот день уже был закрыт ранее.'
              : `+${result.xpEarned} XP · стрик ${result.streak} 🔥 · жизней ${result.lives}/3`
            : 'Нужно минимум 4 из 5. Сессия не засчитана, стрик не вырос. Новая попытка — новая сессия.'}
        </Text>

        {passed && result.newBadges.length > 0 ? (
          <View style={styles.badges}>
            <Text style={styles.badgesLabel}>НОВЫЕ БЕЙДЖИ</Text>
            {result.newBadges.map((badge) => (
              <View key={badge.id} style={styles.badgeRow}>
                <Text style={styles.badgeEmoji}>{badge.emoji}</Text>
                <View style={styles.badgeText}>
                  <Text style={styles.badgeTitle}>{badge.title}</Text>
                  <Text style={styles.badgeDesc}>{badge.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {!passed ? (
          <Text style={styles.resultHint}>
            Совет: пересмотри слова дня и попробуй снова. Тест каждый раз новый — заучить ответы не
            получится.
          </Text>
        ) : null}

        <PrimaryButton label="На главную" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen scroll={false} contentStyle={styles.quizContent}>
      <TopBar
        title="Проверка"
        subtitle={`${topic.emoji} ${topic.title}`}
        right={<Text style={styles.counter}>{index + 1}/{questions.length}</Text>}
      />
      <ProgressBar value={(index + 1) / questions.length} height={7} />

      <View style={styles.questionCard}>
        <Text style={styles.questionLabel}>ВОПРОС {index + 1}</Text>
        <Text style={styles.questionText}>{current.prompt}</Text>
      </View>

      <View style={styles.options}>
        {current.options.map((option, optionIndex) => {
          const active = selected === optionIndex;
          return (
            <Pressable
              key={`${current.id}-${optionIndex}`}
              accessibilityRole="button"
              onPress={() => choose(optionIndex)}
              style={({ pressed }) => [
                styles.option,
                active && styles.optionActive,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.optionIndex, active && styles.optionIndexActive]}>
                <Text style={[styles.optionIndexText, active && styles.optionIndexTextActive]}>
                  {String.fromCharCode(65 + optionIndex)}
                </Text>
              </View>
              <Text style={styles.optionText}>{option}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.quizNote}>
        Правильный ответ не показывается. Нужно 4/5, чтобы закрыть день.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  quizContent: {
    paddingBottom: 24,
  },
  counter: {
    color: colors.accent,
    fontSize: font.h3,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  questionCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 8,
    marginTop: 6,
  },
  questionLabel: {
    color: colors.violet,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  questionText: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 28,
  },
  options: {
    gap: 10,
    flex: 1,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 14,
    minHeight: 62,
  },
  optionActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentDark,
  },
  optionIndex: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIndexActive: {
    backgroundColor: colors.accent,
  },
  optionIndexText: {
    color: colors.muted,
    fontSize: font.small,
    fontWeight: '900',
  },
  optionIndexTextActive: {
    color: colors.bg,
  },
  optionText: {
    flex: 1,
    color: colors.text,
    fontSize: font.body,
    lineHeight: 21,
    fontWeight: '600',
  },
  quizNote: {
    color: colors.faint,
    fontSize: font.tiny,
    textAlign: 'center',
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.75,
  },
  resultContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 60,
  },
  resultEmoji: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 6,
  },
  resultEmojiPass: {
    backgroundColor: colors.accentDark,
    borderColor: '#3D6222',
  },
  resultEmojiFail: {
    backgroundColor: colors.dangerDark,
    borderColor: '#5C252C',
  },
  resultEmojiText: {
    fontSize: 44,
  },
  resultTitle: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  resultScore: {
    color: colors.accent,
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -1.5,
  },
  resultLead: {
    color: colors.muted,
    fontSize: font.body,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  resultHint: {
    color: colors.faint,
    fontSize: font.small,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 320,
  },
  badges: {
    width: '100%',
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  badgesLabel: {
    color: colors.gold,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badgeEmoji: {
    fontSize: 26,
  },
  badgeText: {
    flex: 1,
  },
  badgeTitle: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '800',
  },
  badgeDesc: {
    color: colors.muted,
    fontSize: font.tiny,
  },
});
