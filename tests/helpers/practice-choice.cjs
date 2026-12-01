"use strict";

// 用例按公开词条作答，保留练习接口对正确选项的隐藏，也覆盖没有词库题时的释义选项。
function expectedChoiceText(page, wordId, issued = null) {
  return page.evaluate(
    async ({ wordId, issued }) => {
      const query = (input) => window.leximeet.desktopQuery(input);
      const detail = await query({ kind: "detail", wordId });
      let question = issued;
      if (!question) {
        const position = await query({
          kind: "practice",
          scope: "library",
          mode: "meaning-choice",
          wordId,
        });
        question = await query({
          kind: "practiceQuestion",
          scope: "library",
          cursor: position.cursor || 0,
          mode: "meaning-choice",
          wordId,
          attemptId: position.draft.attemptId,
        });
      }
      const bank = detail.entry?.learning?.practice?.questions?.find(
        (q) => q.prompt === question.prompt,
      );
      const expected = bank
        ? bank.choices.find((choice) => choice.id === bank.answer.choice_ids[0])?.text
        : question.meaning;
      if (!expected || question.options.filter((option) => option.text === expected).length !== 1)
        throw new Error("当前冻结题无法与公开词条的唯一正确选项对应：" + wordId);
      return expected;
    },
    { wordId, issued },
  );
}

module.exports = { expectedChoiceText };
