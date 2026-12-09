import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, usePreventRemove, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/context/AppContext';
import { ProgressBar } from '@/components/ui';
import { colors, font, radii } from '@/theme';
import { isTodayPassed, todayRecord } from '@/lib/engine';
import { formatTimer } from '@/lib/dates';
import { tutorQuestionsFor } from '@/lib/quiz';
import { getTutorFeedback } from '@/lib/tutor';
import { success, tap } from '@/lib/feedback';
import type { LessonDraft, LessonMessage } from '@/types';

export default function SessionScreen() {
  const router = useRouter();
  const {
    state,
    todayTopic,
    lessonDraft,
    stageSession,
    clearStaged,
    saveDraft,
    discardDraft,
  } = useApp();
  const profile = state.profile;
  const targetSec = (profile?.dailyMinutes ?? 20) * 60;
  const resumedDraft = lessonDraft?.topicId === todayTopic.id ? lessonDraft : null;

  const [questions] = useState(() => resumedDraft?.questions ?? tutorQuestionsFor(todayTopic, 5));
  const [messages, setMessages] = useState<LessonMessage[]>(() =>
    resumedDraft?.messages ?? [
      {
        id: 'intro',
        role: 'tutor',
        text: `Тема дня: ${todayTopic.title} ${todayTopic.emoji}\nОтветь на 5 вопросов по-английски. Пиши полными предложениями — я мягко поправлю.`,
      },
      { id: 'q-0', role: 'tutor', text: `1/5 · ${questions[0]}` },
    ],
  );
  const [answered, setAnswered] = useState(resumedDraft?.answered ?? 0);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [activeSec, setActiveSec] = useState(resumedDraft?.activeSec ?? 0);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [allowLeave, setAllowLeave] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const mounted = useRef(true);
  const leaving = useRef(false);

  const makeDraft = (): LessonDraft => ({
    topicId: todayTopic.id,
    activeSec,
    answered,
    questions,
    messages,
    savedAt: Date.now(),
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      setAppActive(status === 'active');
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!appActive || allowLeave || activeSec >= targetSec) return;
    const timer = setInterval(() => {
      setActiveSec((value) => Math.min(targetSec, value + 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [appActive, allowLeave, activeSec, targetSec]);

  useEffect(() => {
    if (allowLeave || leaving.current) return;
    const timer = setTimeout(() => saveDraft(makeDraft()), 1000);
    return () => clearTimeout(timer);
    // Draft persistence intentionally follows every meaningful lesson change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSec, answered, messages, allowLeave]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timeout);
  }, [messages, typing]);

  usePreventRemove(!allowLeave, ({ repeat }) => {
    Alert.alert(
      'Урок ещё не завершён',
      'Можно сохранить ответы и фактическое время, чтобы продолжить позже, либо закончить без зачёта.',
      [
        { text: 'Продолжить урок', style: 'cancel' },
        {
          text: 'Сохранить и выйти',
          onPress: () => {
            leaving.current = true;
            saveDraft(makeDraft());
            setAllowLeave(true);
            repeat();
          },
        },
        {
          text: 'Завершить без зачёта',
          style: 'destructive',
          onPress: () => {
            leaving.current = true;
            clearStaged();
            discardDraft();
            setAllowLeave(true);
            repeat();
          },
        },
      ],
    );
  });

  if (!profile) return <Redirect href="/onboarding" />;
  if (state.lockUntil) return <Redirect href="/locked" />;
  if (isTodayPassed(state)) return <Redirect href="/(tabs)" />;

  const answersDone = answered >= 5;
  const canVerify = answersDone && !typing;
  const timeDone = activeSec >= targetSec;
  const remaining = Math.max(0, targetSec - activeSec);
  const progress = targetSec > 0 ? activeSec / targetSec : 0;
  const record = todayRecord(state);

  const send = async () => {
    const text = input.trim();
    if (!text || typing || answered >= 5) return;
    const question = questions[answered];
    setInput('');
    setAnswered((value) => value + 1);
    setMessages((current) => [
      ...current,
      { id: `u-${Date.now()}`, role: 'user', text },
    ]);
    setTyping(true);
    tap();

    const feedback = await getTutorFeedback(todayTopic, question, text, profile.ai);
    if (!mounted.current) return;

    const nextIndex = answered + 1;
    const followUp =
      nextIndex < questions.length
        ? `\n\n${nextIndex + 1}/5 · ${questions[nextIndex]}`
        : '\n\n5/5 ответов. Отлично! Теперь проверка: 5 вопросов, нужно 4/5.';
    setMessages((current) => [
      ...current,
      { id: `t-${Date.now()}`, role: 'tutor', text: `${feedback.text}${followUp}` },
    ]);
    setTyping(false);
  };

  const goToQuiz = () => {
    if (!canVerify) return;
    success();
    stageSession({
      topicId: todayTopic.id,
      minutes: Math.max(1, Math.ceil(activeSec / 60)),
      answers: 5,
      startedAt: Date.now() - activeSec * 1000,
    });
    leaving.current = true;
    setAllowLeave(true);
    setTimeout(() => router.replace('/quiz'), 60);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.sessionLabel}>СЕССИЯ · {todayTopic.level}</Text>
            <Text style={styles.topicTitle}>
              {todayTopic.emoji} {todayTopic.title}
            </Text>
          </View>
          <View style={[styles.liveDot, { backgroundColor: appActive ? colors.green : colors.gold }]} />
        </View>

        <View style={styles.timerCard}>
          <View style={styles.timerTop}>
            <Text style={styles.timerLabel}>АКТИВНОЕ ВРЕМЯ</Text>
            <Text style={styles.timerHint}>
              {appActive ? 'таймер идёт' : 'пауза'}
            </Text>
          </View>
          <Pressable
            onLongPress={() => {
              if (__DEV__) setActiveSec((value) => Math.min(targetSec, value + 300));
            }}
            delayLongPress={700}
          >
            <Text style={styles.timer}>{formatTimer(activeSec)}</Text>
          </Pressable>
          <ProgressBar value={progress} height={8} />
          <View style={styles.timerBottom}>
            <Text style={styles.timerSmall}>
              {timeDone ? '✅ ориентир выполнен' : `ориентир: ещё ${formatTimer(remaining)}`}
            </Text>
            <Text style={styles.timerSmall}>{answered}/5 ответов</Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.chat}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.bubble,
                message.role === 'user' ? styles.userBubble : styles.tutorBubble,
              ]}
            >
              {message.role === 'tutor' ? <Text style={styles.tutorLabel}>ТЬЮТОР</Text> : null}
              <Text style={[styles.bubbleText, message.role === 'user' && styles.userText]}>
                {message.text}
              </Text>
            </View>
          ))}
          {typing ? (
            <View style={[styles.bubble, styles.tutorBubble, styles.typingBubble]}>
              <Text style={styles.typingText}>печатает…</Text>
            </View>
          ) : null}
        </ScrollView>

        {canVerify ? (
          <Pressable
            accessibilityRole="button"
            onPress={goToQuiz}
            style={({ pressed }) => [styles.verifyButton, pressed && styles.pressed]}
          >
            <Text style={styles.verifyText}>К проверке →</Text>
            <Text style={styles.verifyHint}>5 вопросов · нужно 4/5</Text>
          </Pressable>
        ) : (
          <Text style={styles.gateHint}>
            {answersDone
              ? 'Обрабатываю последний ответ — затем можно сразу перейти к проверке.'
              : `Осталось выполнить заданий: ${5 - answered}. Таймер показывает фактическое время и не блокирует завершение.`}
          </Text>
        )}

        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={answersDone ? 'Ответы получены' : 'Answer in English…'}
            placeholderTextColor={colors.faint}
            selectionColor={colors.accent}
            style={styles.input}
            editable={!typing && !answersDone}
            multiline
            maxLength={400}
            onSubmitEditing={() => void send()}
            blurOnSubmit={false}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Отправить ответ"
            disabled={!input.trim() || typing || answersDone}
            onPress={() => void send()}
            style={({ pressed }) => [
              styles.sendButton,
              (!input.trim() || typing || answersDone) && styles.sendDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.sendIcon}>➤</Text>
          </Pressable>
        </View>
        {record && !record.passed ? (
          <Text style={styles.pastFail}>Прошлая попытка не засчитана — эта сессия решающая.</Text>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  headerText: {
    flex: 1,
  },
  sessionLabel: {
    color: colors.accent,
    fontSize: font.tiny,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  topicTitle: {
    color: colors.text,
    fontSize: font.h2,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  timerCard: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  timerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timerLabel: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  timerHint: {
    color: colors.faint,
    fontSize: font.tiny,
  },
  timer: {
    color: colors.text,
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  timerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timerSmall: {
    color: colors.muted,
    fontSize: font.tiny,
    fontWeight: '600',
  },
  chat: {
    flex: 1,
  },
  chatContent: {
    gap: 8,
    paddingVertical: 4,
    paddingBottom: 8,
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: radii.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 3,
  },
  tutorBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: 5,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.accent,
    borderTopRightRadius: 5,
  },
  tutorLabel: {
    color: colors.violet,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  bubbleText: {
    color: colors.text,
    fontSize: font.body,
    lineHeight: 21,
  },
  userText: {
    color: colors.bg,
    fontWeight: '600',
  },
  typingBubble: {
    paddingVertical: 8,
  },
  typingText: {
    color: colors.muted,
    fontSize: font.small,
    fontStyle: 'italic',
  },
  verifyButton: {
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingVertical: 13,
    alignItems: 'center',
    gap: 1,
  },
  verifyText: {
    color: colors.bg,
    fontSize: 17,
    fontWeight: '900',
  },
  verifyHint: {
    color: '#33470F',
    fontSize: font.tiny,
    fontWeight: '700',
  },
  gateHint: {
    color: colors.muted,
    fontSize: font.tiny,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingBottom: 2,
  },
  input: {
    flex: 1,
    maxHeight: 92,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: font.body,
    lineHeight: 20,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.35,
  },
  sendIcon: {
    color: colors.bg,
    fontSize: 20,
    fontWeight: '900',
    marginLeft: 2,
  },
  pressed: {
    opacity: 0.75,
  },
  pastFail: {
    color: colors.danger,
    fontSize: font.tiny,
    textAlign: 'center',
    paddingBottom: 4,
  },
});
