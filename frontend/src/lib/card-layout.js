import { DETAIL_GROUPS, LEVELS, moveGroup } from "./card-profile.ts";

// 沿用 Core 已保存的标识，避免把公共词书和个人单词本混为一谈。
const identifiers = {
  pronunciations: "pronunciation",
  senses: "meaning",
  contexts: "evidence",
  personal: "note",
  collections: "catalogs",
};
const local = (id) => identifiers[id] || id;
export const dictionarySections = (ids) =>
  ids
    .filter((id) => id !== "collections")
    .map((id) => Object.keys(identifiers).find((field) => identifiers[field] === id) || id);
export const DICTIONARY_GROUPS = DETAIL_GROUPS.map(local);
export const RECORD_CARD_SECTIONS = ["collections", "note", "reviewSummary"];
export const CARD_MODULES = [
  ["pronunciation", "音标与发音"],
  ["meaning", "简短释义"],
  ["explanations", "逐义解释与英文释义"],
  ["usage", "用法与义项标签"],
  ["examples", "词典例句"],
  ["forms", "词形变化"],
  ["lexical", "短语与词汇关系"],
  ["memory", "记忆提示"],
  ["articles", "助记文章"],
  ["catalogs", "词书与词频"],
  ["quiz", "词条自测"],
  ["evidence", "我的阅读语境"],
  ["encounterList", "展开全部遇见"],
  ["collections", "个人单词本"],
  ["note", "我的笔记"],
  ["reviewSummary", "学习概览"],
].map(([id, name]) => ({ id, name }));

function fields(preset) {
  return preset
    .filter((id) => id !== "sources")
    .map(local)
    .flatMap((id) => (id === "note" ? ["collections", "note"] : [id]));
}
export const CARD_LEVELS = [
  { id: "minimal", name: "简约", description: "先看词义", sections: fields(LEVELS.minimal) },
  {
    id: "balanced",
    name: "适中",
    description: "默认推荐 · 发音、例句与语境",
    sections: fields(LEVELS.moderate),
  },
  {
    id: "complete",
    name: "完整",
    description: "用法、助记与学习记录",
    sections: [...fields(LEVELS.complete), "encounterList", "reviewSummary"],
  },
];

export const defaultCardLayout = () => ({
  level: "balanced",
  mode: "preset",
  customSections: CARD_MODULES.map((item) => item.id),
  customSaved: false,
  revision: 0,
});

const supported = new Set(CARD_MODULES.map((item) => item.id));

export const moveRecordCardSection = (sections, id, step) =>
  moveGroup(sections, RECORD_CARD_SECTIONS, id, step);
export const groupOf = (id) =>
  [DICTIONARY_GROUPS, RECORD_CARD_SECTIONS].find((group) => group.includes(id)) || [];
export const reorder = (sections, id, step) => moveGroup(sections, groupOf(id), id, step);

export function visibleCardSections(layout) {
  const source =
    layout?.mode === "custom"
      ? layout.customSections
      : CARD_LEVELS.find(
          (item) => item.id === (layout?.level === "rich" ? "complete" : layout?.level),
        )?.sections || CARD_LEVELS[1].sections;
  if (!Array.isArray(source)) return [...CARD_LEVELS[1].sections];
  const sections = [...new Set(source.filter((id) => supported.has(id)))];
  return sections.includes("meaning") ? sections : [...CARD_LEVELS[1].sections];
}

export function moveCardSection(sections, id, direction) {
  const next = [...sections];
  const from = next.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function toggleCardSection(sections, id) {
  if (!supported.has(id) || id === "meaning") return [...sections];
  return sections.includes(id) ? sections.filter((item) => item !== id) : [...sections, id];
}
