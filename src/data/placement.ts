import type { CefrLevel } from '@/types';

export type PlacementQuestion = {
  id: string;
  level: CefrLevel;
  skill: 'grammar' | 'vocabulary' | 'reading';
  prompt: string;
  options: string[];
  correctIndex: number;
};

const p = (id: string, level: CefrLevel, skill: PlacementQuestion['skill'], prompt: string, options: string[], correctIndex: number): PlacementQuestion =>
  ({ id, level, skill, prompt, options, correctIndex });

// Интерфейс и инструкции — на русском. Английским остаётся только материал,
// который действительно проверяет знание языка.
export const placementQuestions: PlacementQuestion[] = [
  p('a1-1', 'A1', 'grammar', 'Вставь пропущенное слово:\n“I ___ from Russia.”', ['am', 'is', 'are', 'be'], 0),
  p('a1-2', 'A1', 'vocabulary', 'Что означает слово “usually”?', ['никогда', 'обычно', 'сейчас', 'редко'], 1),
  p('a1-3', 'A1', 'grammar', 'Выбери правильный вариант:\n“Can your sister swim?”', ['Yes, she can.', 'Yes, she is.', 'Yes, she does.', 'Yes, she swims.'], 0),
  p('a1-4', 'A1', 'reading', 'Прочитай: “Tom leaves home at 8:15. The journey takes 30 minutes.”\nКогда Том приезжает?', ['В 8:15', 'В 8:30', 'В 8:45', 'В 9:15'], 2),

  p('a2-1', 'A2', 'grammar', 'Вставь пропущенное слово:\n“We ___ dinner when you called.”', ['had', 'were having', 'have had', 'are having'], 1),
  p('a2-2', 'A2', 'vocabulary', 'Что означает “borrow a book”?', ['купить книгу', 'одолжить свою книгу', 'взять книгу на время', 'вернуть книгу'], 2),
  p('a2-3', 'A2', 'grammar', 'Выбери правильный вариант:\n“This bag is ___ than mine.”', ['more heavy', 'heaviest', 'heavier', 'the heavier'], 2),
  p('a2-4', 'A2', 'reading', 'Прочитай: “The museum is free on Tuesdays, but today visitors must pay £8.”\nКакой сегодня день?', ['Вторник', 'Не вторник', 'Выходной', 'Определить нельзя'], 1),

  p('b1-1', 'B1', 'grammar', 'Вставь пропущенное слово:\n“If I ___ more time, I would learn Spanish.”', ['have', 'had', 'will have', 'would have'], 1),
  p('b1-2', 'B1', 'vocabulary', 'Что значит “put off the meeting”?', ['назначить встречу', 'отложить встречу', 'провести встречу', 'отменить навсегда'], 1),
  p('b1-3', 'B1', 'grammar', 'Как правильно передать чужие слова?\nAnna said: “I am tired.”', ['Anna said she is tired.', 'Anna said she was tired.', 'Anna said I was tired.', 'Anna told she tired.'], 1),
  p('b1-4', 'B1', 'reading', 'Прочитай: “Although Mark had prepared carefully, the interview did not go as he had hoped.”\nЧто произошло?', ['Марк не готовился', 'Интервью отменили', 'Результат оказался хуже ожиданий', 'Марк получил работу'], 2),

  p('b2-1', 'B2', 'grammar', 'Вставь пропущенное слово:\n“I wish I ___ more attention during the lecture.”', ['paid', 'had paid', 'would pay', 'have paid'], 1),
  p('b2-2', 'B2', 'vocabulary', 'Как лучше перевести “a compelling argument”?', ['спорный аргумент', 'убедительный аргумент', 'банальный аргумент', 'неуместный аргумент'], 1),
  p('b2-3', 'B2', 'grammar', 'Выбери правильный вариант:\n“Hardly ___ home when the phone rang.”', ['I had reached', 'had I reached', 'I reached', 'did I reach'], 1),
  p('b2-4', 'B2', 'reading', 'Прочитай: “The proposal is viable, albeit costly.”\nКак автор оценивает предложение?', ['Невозможное и дешёвое', 'Осуществимое, но дорогое', 'Рискованное, зато бесплатное', 'Уже отклонённое'], 1),

  p('c1-1', 'C1', 'grammar', 'Вставь пропущенную форму:\n“Had it not been for her help, we ___ the deadline.”', ['would miss', 'would have missed', 'had missed', 'will miss'], 1),
  p('c1-2', 'C1', 'vocabulary', 'Что означает “ubiquitous”?', ['редкий', 'вредный', 'встречающийся повсюду', 'временный'], 2),
  p('c1-3', 'C1', 'grammar', 'Выбери правильный вариант:\n“The committee recommended that he ___ immediately.”', ['resigns', 'resigned', 'resign', 'will resign'], 2),
  p('c1-4', 'C1', 'reading', 'Прочитай: “Her praise was so faint as to be tantamount to criticism.”\nКакова была её реакция?', ['Очень восторженная', 'Едва положительная', 'Открыто гневная', 'Полностью безразличная'], 1),
];

export function placementLevel(score: number): CefrLevel {
  if (score <= 5) return 'A1';
  if (score <= 9) return 'A2';
  if (score <= 13) return 'B1';
  if (score <= 17) return 'B2';
  return 'C1';
}
