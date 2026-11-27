export interface QuizIntentResult {
  isQuizRequest: boolean;
  subject: string;
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

// Explicitly excluded requests that belong to App Builder, coding scripts, or informational explanations
const NON_CHAT_QUIZ_PATTERN =
  /\b(quiz\s+(?:app|webapp|web\s*app|website|webpage|site|platform|dashboard|game|ui|component|page)|flashcard\s+app|html\s+quiz|react\s+quiz|build\s+(?:a|an)\s+.*quiz\s+app|sql\s+query|python\s+script|json\s+schema)\b/i;

const PURE_INFO_ABOUT_QUIZ_PATTERN =
  /^(?:what\s+is\s+(?:a|an)\s+(?:quiz|pop\s+quiz|turing\s+test|iq\s+test)|why\s+(?:do|are)\s+quizzes|how\s+(?:do|to)\s+(?:study|prepare\s+for)\s+(?:a\s+)?quiz|history\s+of\s+quizzes)\b/i;

// Strong triggers for taking / generating a subject quiz right in chat
const QUIZ_INTENT_PATTERN =
  /\b(quiz(?:\s+me)?|trivia|mcq|mcqs|multiple[\s-]?choice\s+questions?|practice\s+(?:test|questions)|pop\s+quiz|mock\s+test|knowledge\s+(?:check|test)|test\s+(?:me|my\s+knowledge))\b/i;

const ASK_QUESTIONS_PATTERN =
  /\b(?:ask|give|make|create|generate|start|run|prepare|send|do)\s+(?:me\s+)?(?:\d+\s+)?(?:questions?|mcqs?|trivia)\s+(?:on|about|in|for|of)\s+(.+)/i;

function extractDifficulty(prompt: string): 'easy' | 'medium' | 'hard' {
  if (/\b(easy|beginner|basic|simple|kids?|elementary|starter|intro)\b/i.test(prompt)) {
    return 'easy';
  }
  if (/\b(hard|difficult|advanced|expert|tough|challenging|competitive|olympiad)\b/i.test(prompt)) {
    return 'hard';
  }
  return 'medium';
}

function extractQuestionCount(prompt: string): number {
  const match = prompt.match(
    /\b(\d{1,2})\s+(?:(?:easy|medium|hard|difficult|basic|simple|quick|short|fun|advanced|expert|challenging|trivia|multiple[\s-]?choice)\s+)*(?:questions?|qs|mcqs?|items?)\b/i
  );
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (!Number.isNaN(parsed)) {
      return Math.min(10, Math.max(3, parsed));
    }
  }
  return 5;
}

function cleanSubject(raw: string): string {
  let cleaned = raw
    .replace(
      /\b(?:with|of|having)\s+\d{1,2}\s+(?:(?:easy|medium|hard|difficult|basic|simple|quick|short|fun|advanced|expert|challenging|trivia|multiple[\s-]?choice)\s+)*(?:questions?|qs|mcqs?|items?)\b/gi,
      ''
    )
    .replace(
      /\b\d{1,2}\s+(?:(?:easy|medium|hard|difficult|basic|simple|quick|short|fun|advanced|expert|challenging|trivia|multiple[\s-]?choice)\s+)*(?:questions?|qs|mcqs?|items?)\b/gi,
      ''
    )
    .replace(/\b(?:easy|medium|hard|difficult|beginner|basic|advanced|expert|challenging|interactive|quick|short|fun)\b/gi, '')
    .replace(/\b(?:please|can\s+you|could\s+you|would\s+you|give\s+me|make\s+me|create|generate|start|run|prepare|send|ask\s+me|test\s+my\s+knowledge|quiz\s+me|quiz|trivia|mcqs?|multiple[\s-]?choice|questions?|test|pop\s+quiz|mock\s+test)\b/gi, '')
    .replace(/\b(?:on|about|in|for|of|with|a|an|the|my|some)\b/gi, ' ')
    .replace(/[^\w\s+#.&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length < 2) {
    return 'General Knowledge';
  }

  return cleaned
    .split(' ')
    .slice(0, 6)
    .map((w) => (w.length <= 2 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

export function detectQuizIntent(rawPrompt: string): QuizIntentResult {
  const prompt = (rawPrompt || '').trim();
  if (!prompt || prompt.length < 4) {
    return { isQuizRequest: false, subject: '', questionCount: 5, difficulty: 'medium' };
  }

  if (NON_CHAT_QUIZ_PATTERN.test(prompt) || PURE_INFO_ABOUT_QUIZ_PATTERN.test(prompt)) {
    return { isQuizRequest: false, subject: '', questionCount: 5, difficulty: 'medium' };
  }

  const askQuestionsMatch = prompt.match(ASK_QUESTIONS_PATTERN);
  if (!QUIZ_INTENT_PATTERN.test(prompt) && !askQuestionsMatch) {
    return { isQuizRequest: false, subject: '', questionCount: 5, difficulty: 'medium' };
  }

  const rawSubjectSource = askQuestionsMatch?.[1] || prompt;
  const subject = cleanSubject(rawSubjectSource);

  return {
    isQuizRequest: true,
    subject,
    questionCount: extractQuestionCount(prompt),
    difficulty: extractDifficulty(prompt),
  };
}
