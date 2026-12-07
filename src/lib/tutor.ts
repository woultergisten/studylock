import type { AiConfig, Topic } from '@/types';

export const TUTOR_SYSTEM_PROMPT = `You are a friendly English tutor for a 13-year-old Russian-speaking student who is preparing for IELTS 6.5.
Rules:
- Speak simple English at A2-B1 level. Use short sentences.
- Be warm, calm and encouraging. Never shame the student.
- If the student makes a mistake, correct only ONE important mistake and explain it in one short sentence.
- Do not ask new questions in the feedback. The app asks the next question separately.
- Keep every reply under 45 words.
- The student must answer five questions during a 20-minute session.`;

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`;
}

type ChatCompletionResponse = {
  choices?: { message?: { content?: string } }[];
};

async function remoteFeedback(
  topic: Topic,
  question: string,
  answer: string,
  ai: AiConfig,
): Promise<string | null> {
  const endpoint = normalizeBaseUrl(ai.baseUrl);
  if (!endpoint || !ai.model.trim()) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (ai.apiKey.trim()) headers.Authorization = `Bearer ${ai.apiKey.trim()}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: ai.model.trim(),
        temperature: 0.6,
        max_tokens: 160,
        messages: [
          {
            role: 'system',
            content: `${TUTOR_SYSTEM_PROMPT}\nToday's topic: ${topic.title} (${topic.level}). Useful vocabulary: ${topic.vocabulary
              .map((word) => word.en)
              .join(', ')}.`,
          },
          {
            role: 'user',
            content: `Question: ${question}\nStudent's answer: ${answer}\n\nGive 1-2 sentences of friendly feedback in English. Correct only one important mistake. Do not ask a new question.`,
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as ChatCompletionResponse;
    const text = data.choices?.[0]?.message?.content?.trim();
    return text && text.length > 0 ? text : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function offlineFeedback(answer: string): string {
  const normalized = answer.toLowerCase();
  const corrections: { test: RegExp; fix: string }[] = [
    { test: /\bi am agree\b/, fix: 'Say “I agree”, not “I am agree”.' },
    { test: /\bmore better\b/, fix: 'Say “better”, not “more better”.' },
    { test: /\bdidn'?t went\b/, fix: 'After “didn’t”, use the base verb: “didn’t go”.' },
    { test: /\bhe don'?t\b/, fix: 'Use “he doesn’t”, not “he don’t”.' },
    { test: /\bshe don'?t\b/, fix: 'Use “she doesn’t”, not “she don’t”.' },
    { test: /\bpeoples\b/, fix: '“People” is already plural — no “s”.' },
    { test: /\binformations\b/, fix: '“Information” is uncountable — no “s”.' },
  ];

  const correction = corrections.find((item) => item.test.test(normalized));
  if (correction) return `${correction.fix} Keep going!`;
  if (normalized.trim().split(/\s+/).length < 4) {
    return 'Good start! Try a full sentence next time — for example, add “because…”.';
  }
  if (normalized.includes(' because ')) {
    return 'Great answer — you explained your idea with “because”. That is exactly what IELTS needs.';
  }
  if (answer.length > 140) {
    return 'Wow, a detailed answer! Nice work. Keep it clear and natural.';
  }
  return 'Good answer! Your English is getting stronger. Let’s continue.';
}

export async function getTutorFeedback(
  topic: Topic,
  question: string,
  answer: string,
  ai: AiConfig,
): Promise<{ text: string; source: 'ai' | 'offline' }> {
  if (ai.enabled) {
    const remote = await remoteFeedback(topic, question, answer, ai);
    if (remote) return { text: remote, source: 'ai' };
  }
  return { text: offlineFeedback(answer), source: 'offline' };
}
