import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Card, PrimaryButton, ProgressBar, Screen } from '@/components/ui';
import { placementLevel, placementQuestions } from '@/data/placement';
import { useApp } from '@/context/AppContext';
import { colors, radii } from '@/theme';
import { success, tap } from '@/lib/feedback';

export default function PlacementScreen() {
  const router = useRouter();
  const { hydrated, state, completePlacement } = useApp();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<ReturnType<typeof buildResult> | null>(null);

  if (!hydrated) return null;
  if (!state.profile) return <Redirect href="/onboarding" />;
  if (state.placement && !result) return <Redirect href="/(tabs)" />;

  const question = placementQuestions[index];

  const next = () => {
    if (selected === null) return;
    tap();
    const nextAnswers = [...answers, selected];
    if (index < placementQuestions.length - 1) {
      setAnswers(nextAnswers);
      setIndex(index + 1);
      setSelected(null);
      return;
    }
    const nextResult = buildResult(nextAnswers);
    completePlacement(nextResult);
    setResult(nextResult);
    success();
  };

  const dontKnow = () => {
    setSelected(-1);
    tap();
  };

  if (result) {
    const pct = Math.round((result.score / result.total) * 100);
    return (
      <Screen contentStyle={styles.content} bottomInset>
        <Text style={styles.eyebrow}>ВХОДНАЯ ОЦЕНКА ГОТОВА</Text>
        <Text style={styles.title}>Твой уровень — {result.level}</Text>
        <Text style={styles.subtitle}>
          Это ориентировочная оценка. Ежедневные задания начнутся с подходящей сложности.
        </Text>
        <Card tone="accent" style={styles.resultCard}>
          <Text style={styles.level}>{result.level}</Text>
          <Text style={styles.score}>{result.score}/{result.total} · {pct}%</Text>
        </Card>
        <SkillRow label="Грамматика" value={result.grammar} />
        <SkillRow label="Словарный запас" value={result.vocabulary} />
        <SkillRow label="Чтение" value={result.reading} />
        <Text style={styles.note}>
          Результат ежедневного теста 4/5 засчитывает только учебный день и сам по себе не меняет CEFR.
        </Text>
        <PrimaryButton label="Начать обучение" icon="▶" onPress={() => router.replace('/(tabs)')} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.content} bottomInset>
      <View style={styles.topline}>
        <Text style={styles.eyebrow}>ОПРЕДЕЛЯЕМ УРОВЕНЬ</Text>
        <Text style={styles.counter}>{index + 1}/{placementQuestions.length}</Text>
      </View>
      <ProgressBar value={(index + 1) / placementQuestions.length} height={8} />
      <Text style={styles.title}>Входной тест</Text>
      <Text style={styles.subtitle}>Не подглядывай: так обучение точнее подстроится под тебя.</Text>
      <Card style={styles.questionCard}>
        <Text style={styles.levelTag}>{skillName(question.skill)}</Text>
        <Text style={styles.question}>{question.prompt}</Text>
        <View style={styles.options}>
          {question.options.map((option, optionIndex) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              onPress={() => setSelected(optionIndex)}
              style={[styles.option, selected === optionIndex && styles.optionSelected]}
            >
              <Text style={[styles.optionLetter, selected === optionIndex && styles.optionTextSelected]}>
                {String.fromCharCode(65 + optionIndex)}
              </Text>
              <Text style={[styles.optionText, selected === optionIndex && styles.optionTextSelected]}>{option}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <PrimaryButton
        label="Не знаю — пропустить"
        variant="ghost"
        onPress={dontKnow}
        disabled={selected === -1}
      />
      <PrimaryButton label={index === placementQuestions.length - 1 ? 'Узнать уровень' : 'Далее'} onPress={next} disabled={selected === null} />
    </Screen>
  );
}

function buildResult(answers: number[]) {
  let score = 0;
  const skills = { grammar: [0, 0], vocabulary: [0, 0], reading: [0, 0] };
  placementQuestions.forEach((question, index) => {
    const correct = answers[index] === question.correctIndex;
    skills[question.skill][1] += 1;
    if (correct) {
      score += 1;
      skills[question.skill][0] += 1;
    }
  });
  const pct = (key: keyof typeof skills) => Math.round((skills[key][0] / skills[key][1]) * 100);
  return {
    level: placementLevel(score), score, total: placementQuestions.length,
    grammar: pct('grammar'), vocabulary: pct('vocabulary'), reading: pct('reading'),
    completedAt: new Date().toISOString(),
  };
}

const skillName = (skill: 'grammar' | 'vocabulary' | 'reading') =>
  ({ grammar: 'грамматика', vocabulary: 'слова', reading: 'чтение' })[skill];

function SkillRow({ label, value }: { label: string; value: number }) {
  return <Card style={styles.skill}><View style={styles.skillHeader}><Text style={styles.skillLabel}>{label}</Text><Text style={styles.skillValue}>{value}%</Text></View><ProgressBar value={value / 100} height={7} /></Card>;
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 18, maxWidth: 760, width: '100%', alignSelf: 'center' },
  topline: { flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: colors.accent, fontSize: 13, fontWeight: "700", letterSpacing: 1.5 },
  counter: { color: colors.muted, fontWeight: "700" },
  title: { color: colors.text, fontSize: 34, fontWeight: "900", marginTop: 8 },
  subtitle: { color: colors.muted, fontSize: 17, lineHeight: 25 },
  questionCard: { gap: 18, padding: 22 },
  levelTag: { color: colors.accent, fontWeight: "700", textTransform: 'uppercase' },
  question: { color: colors.text, fontSize: 23, lineHeight: 32, fontWeight: "700" },
  options: { gap: 11 },
  option: { minHeight: 58, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  optionSelected: { borderColor: colors.accent, backgroundColor: colors.accentDark },
  optionLetter: { color: colors.accent, fontWeight: "900", width: 20 },
  optionText: { color: colors.text, fontSize: 17, flex: 1 },
  optionTextSelected: { color: colors.accent },
  resultCard: { alignItems: 'center', padding: 30 },
  level: { color: colors.accent, fontSize: 72, fontWeight: "900" },
  score: { color: colors.text, fontSize: 19, fontWeight: "700" },
  skill: { gap: 10 },
  skillHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  skillLabel: { color: colors.text, fontWeight: "700" },
  skillValue: { color: colors.accent, fontWeight: "700" },
  note: { color: colors.muted, lineHeight: 21 },
});
