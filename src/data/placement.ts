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

// Questions grow gradually from A1 to C1. They test recognition, not speaking,
// so the result is deliberately described as an estimate.
export const placementQuestions: PlacementQuestion[] = [
  p('a1-1', 'A1', 'grammar', 'My name ___ Alex.', ['am', 'is', 'are', 'be'], 1),
  p('a1-2', 'A1', 'vocabulary', 'Choose the opposite of “big”.', ['long', 'small', 'short', 'slow'], 1),
  p('a1-3', 'A1', 'grammar', 'She ___ to school every day.', ['go', 'goes', 'going', 'gone'], 1),
  p('a1-4', 'A1', 'reading', '“The shop closes at six.” When can you buy something?', ['At 5:30', 'At 6:30', 'At 7:00', 'At midnight'], 0),
  p('a2-1', 'A2', 'grammar', 'We ___ this film yesterday.', ['see', 'saw', 'have see', 'are seeing'], 1),
  p('a2-2', 'A2', 'vocabulary', 'If something is “cheap”, it…', ['costs little', 'is very heavy', 'is broken', 'looks old'], 0),
  p('a2-3', 'A2', 'grammar', 'I have lived here ___ 2022.', ['for', 'since', 'from', 'during'], 1),
  p('a2-4', 'A2', 'reading', 'Anna missed the bus, so she arrived late. Why was Anna late?', ['She overslept', 'The bus broke down', 'She missed the bus', 'She walked slowly'], 2),
  p('b1-1', 'B1', 'grammar', 'If I ___ more time, I would learn Spanish.', ['have', 'had', 'will have', 'would have'], 1),
  p('b1-2', 'B1', 'vocabulary', '“To avoid” a problem means to…', ['create it', 'explain it', 'stay away from it', 'solve it together'], 2),
  p('b1-3', 'B1', 'grammar', 'The homework ___ before the lesson started.', ['finished', 'had been finished', 'has finished', 'was finishing'], 1),
  p('b1-4', 'B1', 'reading', 'Despite the rain, the match continued. What happened?', ['The match was cancelled', 'They kept playing', 'It stopped raining', 'Nobody arrived'], 1),
  p('b2-1', 'B2', 'grammar', 'I wish I ___ more attention during the lecture.', ['paid', 'had paid', 'would pay', 'have paid'], 1),
  p('b2-2', 'B2', 'vocabulary', 'A “compelling” argument is…', ['confusing', 'convincing', 'irrelevant', 'ordinary'], 1),
  p('b2-3', 'B2', 'grammar', 'Hardly ___ home when the phone rang.', ['I had reached', 'had I reached', 'I reached', 'did I reach'], 1),
  p('b2-4', 'B2', 'reading', 'The proposal is viable, albeit costly. It is…', ['impossible and cheap', 'possible but expensive', 'risky but free', 'already rejected'], 1),
  p('c1-1', 'C1', 'grammar', 'Had it not been for her help, we ___ the deadline.', ['would miss', 'would have missed', 'had missed', 'will miss'], 1),
  p('c1-2', 'C1', 'vocabulary', '“Ubiquitous” most nearly means…', ['rare', 'harmful', 'present everywhere', 'temporary'], 2),
  p('c1-3', 'C1', 'grammar', 'The committee recommended that he ___ immediately.', ['resigns', 'resigned', 'resign', 'will resign'], 2),
  p('c1-4', 'C1', 'reading', 'Her praise was so faint as to be tantamount to criticism. She was…', ['highly enthusiastic', 'barely positive', 'openly furious', 'completely silent'], 1),
];

export function placementLevel(score: number): CefrLevel {
  if (score <= 5) return 'A1';
  if (score <= 9) return 'A2';
  if (score <= 13) return 'B1';
  if (score <= 17) return 'B2';
  return 'C1';
}
