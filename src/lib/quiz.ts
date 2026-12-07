import type { QuizQuestion, Topic } from '@/types';

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function buildQuiz(topic: Topic, count = 5): QuizQuestion[] {
  return shuffle(topic.quiz)
    .slice(0, count)
    .map((question) => {
      const indexed = question.options.map((label, index) => ({ label, index }));
      const mixed = shuffle(indexed);
      return {
        id: question.id,
        prompt: question.prompt,
        options: mixed.map((item) => item.label),
        correctIndex: mixed.findIndex((item) => item.index === question.correctIndex),
        explanation: question.explanation,
      };
    });
}

export function tutorQuestionsFor(topic: Topic, count = 5): string[] {
  return shuffle(topic.tutorQuestions).slice(0, count);
}
