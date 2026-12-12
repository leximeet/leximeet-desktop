import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_PROFILE,
  DETAIL_GROUPS,
  LEVELS,
  groupForms,
  lexicalText,
  moveGroup,
  orderedSenses,
  readings,
  summary,
} from "../src/lib/card-profile.ts";

// 冻结 0.0.5 的最小字段组合。短语对象为单独构造的接口样例。
const run = {
  headword: "run",
  senses: [
    { sense_id: "rare", display_order: 52, pos: "adj", short_gloss: "熔化的；铸成的" },
    { sense_id: "noun", display_order: 0, pos: "noun", short_gloss: "奔跑；跑步" },
    { sense_id: "verb", display_order: 1, pos: "verb", short_gloss: "奔跑" },
  ],
  pronunciations: [
    { notation: "IPA", text: "/ɹʊn/", region: null },
    { notation: "IPA", text: "/ɹʌn/", region: "en-US" },
    { notation: "IPA", text: "/ɹʌn/", region: "en-GB" },
    { notation: "IPA", text: "/ɹʌn/", region: "en-GB" },
    { notation: "ARPABET", text: "R AH1 N", region: "en-US" },
  ],
};
test("词卡 v1 按原词典顺序显示多义词，摘要不重复，未标地区的音标不冒充英美音", () => {
  assert.equal(CARD_PROFILE, "leximeet.word-card/1");
  assert.deepEqual(
    orderedSenses(run).map((item) => item.sense_id),
    ["noun", "verb", "rare"],
  );
  assert.equal(summary(run), "奔跑；跑步");
  assert.equal(run.senses[0]?.sense_id, "rare");
  assert.deepEqual(
    readings(run).map((p) => p.label),
    ["美", "英", "IPA"],
  );
  assert.equal(summary({ ecdict: { zh_fallback: "回退词义" } }), "回退词义");
  assert.equal(summary({}), "");
  assert.deepEqual(readings({}), []);
  assert.equal(
    lexicalText({ phrase: "run out", translation: "用完", source_payload: "internal" }),
    "run out · 用完",
  );
});
test("三档都保留来源，移动只作用于词典组，快捷操作不改变原数组", () => {
  assert.deepEqual(Object.keys(LEVELS), ["minimal", "moderate", "complete"]);
  for (const fields of Object.values(LEVELS)) {
    assert.ok(fields.some((id) => id === "senses"));
    assert.equal(fields.at(-1), "sources");
  }
  const start = ["senses", "examples", "personal", "forms", "sources"];
  const moved = moveGroup(start, DETAIL_GROUPS, "forms", -1);
  assert.deepEqual(moved, ["senses", "forms", "personal", "examples", "sources"]);
  assert.deepEqual(moveGroup(moved, DETAIL_GROUPS, "forms", -1), moved);
  assert.deepEqual(moveGroup(moved, DETAIL_GROUPS, "forms", 1), start);
  assert.deepEqual(moveGroup(start, DETAIL_GROUPS, "sources", -1), start);
});

test("同形词保留各自用法，去除重复的语法标签", () => {
  assert.deepEqual(
    groupForms([
      { text: "ran", tags: ["past"] },
      { text: "ran", tags: ["past", "plural"] },
      { text: "ran", tags: ["past"] },
    ]),
    [{ text: "ran", labels: ["过去式", "过去时 复数"] }],
  );
});
