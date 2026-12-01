// 发行词包沿用 v2 结构，旧词卡可以缺少两个学习模块。
export type PronunciationHint = {
  text: string;
  stress: number[];
  tip?: string;
  source: string;
  pronunciation_index?: number;
};
export const questionKinds = {
  meaning_choice: "辨认词义",
  context_cloze: "语境填空",
  word_choice: "根据释义选词",
  reference_choice: "英文参见",
  form_choice: "词形变化",
} as const;
export type BankQuestion = {
  question_id: string;
  kind: keyof typeof questionKinds;
  prompt: string;
  choices: { id: string; text: string }[];
  answer: { choice_ids: string[]; text: string; explanation_zh: string };
};
export type QuestionReference = {
  releaseSha256: string;
  questionId: string;
  kind: BankQuestion["kind"];
  selectedChoiceId?: string;
};

// 过滤未来题型和不完整的旧题，避免向用户展示无法判答的选择题。
export function usableQuestions(
  questions: BankQuestion[] | undefined,
  entryId: string,
): BankQuestion[] {
  return (Array.isArray(questions) ? questions : []).filter((q) => {
    if (
      !q ||
      !Object.hasOwn(questionKinds, q.kind) ||
      q.question_id !== entryId + ":" + q.kind ||
      !q.prompt ||
      !Array.isArray(q.choices) ||
      q.choices.length !== 4 ||
      q.answer?.choice_ids?.length !== 1 ||
      !q.answer.explanation_zh
    )
      return false;
    const ids = new Set(q.choices.filter((c) => c?.text && /^[A-D]$/.test(c.id)).map((c) => c.id));
    return (
      ids.size === 4 &&
      q.choices.some((c) => c.id === q.answer.choice_ids[0] && c.text === q.answer.text)
    );
  });
}
