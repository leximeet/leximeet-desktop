// 两端随包冻结同一份阅读合同。只处理公共词典字段，私人内容由各端单独渲染。
export const CARD_PROFILE = "leximeet.word-card/1";
export const DETAIL_GROUPS = [
  "examples",
  "forms",
  "lexical",
  "memory",
  "articles",
  "collections",
  "quiz",
] as const;
export const LEVELS = {
  minimal: ["senses", "sources"],
  moderate: [
    "pronunciations",
    "senses",
    "examples",
    "forms",
    "quiz",
    "contexts",
    "personal",
    "sources",
  ],
  complete: [
    "pronunciations",
    "senses",
    "explanations",
    "usage",
    ...DETAIL_GROUPS,
    "contexts",
    "personal",
    "sources",
  ],
} as const;

export type Sense = {
  sense_id: string;
  display_order?: number;
  pos?: string;
  short_gloss?: string | null;
  english_gloss?: string | null;
  learner_explanation_zh?: string | null;
  usage_note_zh?: string | null;
  labels?: { code: string }[];
  topics?: { code: string }[];
  examples?: { text: string; translation?: string | null; source?: string }[];
  source_ref?: Record<string, unknown>;
};
export type CardEntry = {
  entry_id?: string;
  headword?: string;
  headword_summary_zh?: string | null;
  origin?: string;
  audit_status?: string;
  editorial?: { display_zh?: string | null };
  senses?: Sense[];
  pronunciations?: {
    notation: string;
    text: string;
    region?: string | null;
    pos?: string | null;
  }[];
  forms?: { text: string; tags: string[] }[];
  memory_hook_zh?: string | null;
  study_notes_zh?: string[];
  ecdict?: {
    zh_fallback?: string | null;
    en_fallback?: string | null;
    legacy_phonetic?: string | null;
    frequency_ranks?: Record<string, number>;
    exam_tags?: { code: string }[];
  };
  learning?: {
    lexical?: Record<string, unknown[]>;
    mnemonics?: { content: string; kind: string; source: string }[];
    collections?: unknown[];
  };
};

const parts: Record<string, string> = {
  noun: "n.",
  verb: "v.",
  adj: "adj.",
  adv: "adv.",
  name: "专名",
  phrase: "短语",
  intj: "感叹词",
  prep: "prep.",
  pron: "pron.",
  det: "限定词",
  conj: "conj.",
  article: "冠词",
  num: "数词",
  proverb: "谚语",
  prefix: "前缀",
  suffix: "后缀",
};
export const part = (value = "") => parts[value] || value;
export const gloss = (sense: Sense) =>
  sense.short_gloss || sense.learner_explanation_zh || sense.english_gloss || "";
export function orderedSenses(entry?: CardEntry | null) {
  return [...(entry?.senses || [])]
    .filter(gloss)
    .sort((a, b) => (a.display_order ?? Infinity) - (b.display_order ?? Infinity));
}
export function summary(entry?: CardEntry | null, fallback = "") {
  const senses = orderedSenses(entry);
  const brief = senses.slice(0, 2).flatMap(
    (s) =>
      s.short_gloss
        ?.split(/[；;]/)
        .map((x) => x.trim())
        .filter(Boolean) || [],
  );
  return (
    entry?.editorial?.display_zh ||
    [...new Set(brief)].slice(0, 3).join("；") ||
    entry?.headword_summary_zh ||
    entry?.ecdict?.zh_fallback ||
    senses[0]?.learner_explanation_zh ||
    senses[0]?.english_gloss ||
    entry?.ecdict?.en_fallback ||
    fallback
  );
}

// IPA 的地区来自原标注。旧音标和未标地区的读音不能当作美音或英音。
export function readings(entry?: CardEntry | null, fallback = "") {
  const ipa = (entry?.pronunciations || []).filter((p) => p.notation === "IPA" && p.text);
  const seen = new Set<string>();
  const rows = ipa
    .map((p) => ({
      label: p.region === "en-US" ? "美" : p.region === "en-GB" ? "英" : p.region || "IPA",
      text: p.text,
    }))
    .filter((p) => {
      const key = p.label + ":" + p.text;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const legacy = entry?.ecdict?.legacy_phonetic || fallback;
  if (!rows.length && legacy) rows.push({ label: "音标", text: legacy });
  const first = ["美", "英"].flatMap((label) => rows.find((p) => p.label === label) || []);
  return first.length ? [...first, ...rows.filter((p) => !first.includes(p))] : rows;
}

// 仅取可读字段，关系对象中的内部标识和来源载荷不进入用户界面。
export function lexicalText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const item = value as Record<string, unknown>;
  const head = [item.headword, item.word, item.text, item.phrase].find(
    (x) => typeof x === "string" && x,
  );
  const meaning = [item.meaning, item.translation, item.gloss, item.short_gloss].find(
    (x) => typeof x === "string" && x,
  );
  return [head, meaning].filter(Boolean).join(" · ");
}
export function moveGroup<T extends string>(
  sections: readonly T[],
  group: readonly string[],
  id: T,
  direction: number,
) {
  const next = [...sections];
  const ordered = sections.filter((s) => group.includes(s));
  const index = ordered.indexOf(id);
  const target = ordered[index + direction];
  if (index >= 0 && target) {
    const a = next.indexOf(id),
      b = next.indexOf(target);
    [next[a], next[b]] = [target, id];
  }
  return next;
}

// 同一拼写可有多种语法用途。常见形式优先，其余标签按原记录保留在展开项。
const formNames: Record<string, string> = {
  plural: "复数",
  past: "过去式",
  "participle past": "过去分词",
  "participle present": "现在分词",
  "present singular third-person": "第三人称单数",
  comparative: "比较级",
  superlative: "最高级",
};
const grammar: Record<string, string> = {
  "first-person": "第一人称",
  "second-person": "第二人称",
  "third-person": "第三人称",
  singular: "单数",
  plural: "复数",
  past: "过去时",
  present: "现在时",
  participle: "分词",
  subjunctive: "虚拟式",
  imperative: "祈使式",
  colloquial: "口语",
  nonstandard: "非标准",
  archaic: "古用法",
};
export function groupForms(forms: CardEntry["forms"] = []) {
  const rows = new Map<string, Set<string>>();
  for (const form of forms) {
    if (!form.text) continue;
    const labels = rows.get(form.text) || new Set<string>();
    const key = [...(form.tags || [])].sort().join(" ");
    if (key) labels.add(formNames[key] || form.tags.map((t) => grammar[t] || t).join(" "));
    rows.set(form.text, labels);
  }
  return [...rows].map(([text, tags]) => ({ text, labels: [...tags] }));
}
