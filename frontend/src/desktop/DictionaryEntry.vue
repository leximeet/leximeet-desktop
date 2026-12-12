<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { gloss, lexicalText, orderedSenses, part, type CardEntry } from "../lib/card-profile.ts";
import ReadableText from "./ReadableText.vue";
const props = defineProps<{
  entry: CardEntry;
  sections: readonly string[];
  minimal?: boolean;
  preview?: boolean;
  catalogName?: (item: unknown) => string;
}>();
const has = (id: string) => props.sections.includes(id);
const senses = computed(() => orderedSenses(props.entry));
const count = computed(() => (props.preview || props.minimal ? 1 : 3));
const expanded = ref(false),
  moreExamples = ref(false),
  moreForms = ref(false);
watch(
  () => [props.entry.entry_id, props.minimal],
  () => {
    expanded.value = moreExamples.value = moreForms.value = false;
  },
);
const visible = computed(() =>
  expanded.value ? senses.value : senses.value.slice(0, count.value),
);
const examples = computed(() =>
  senses.value.flatMap((sense, index) =>
    (sense.examples || [])
      .filter((item) => item.text)
      .map((item) => ({ ...item, index, meaning: gloss(sense) })),
  ),
);
// 首屏优先给两个不同的义项各一例。展开仍按词典的义项顺序显示全部例句。
const shownExamples = computed(() => {
  if (moreExamples.value) return examples.value;
  const first = examples.value[0];
  if (!first) return [];
  const second = examples.value.find((item) => item.index !== first.index) || examples.value[1];
  return props.preview || !second ? [first] : [first, second];
});
const forms = computed(() => {
  const names: Record<string, string> = {
    plural: "复数",
    past: "过去式",
    "participle past": "过去分词",
    "participle present": "现在分词",
    "present singular third-person": "第三人称单数",
    comparative: "比较级",
    superlative: "最高级",
  };
  const rows = new Map<string, Set<string>>();
  for (const form of props.entry.forms || []) {
    if (!form.text) continue;
    const label = [...(form.tags || [])].sort().join(" ");
    const values = rows.get(form.text) || new Set<string>();
    if (label) values.add(names[label] || label);
    rows.set(form.text, values);
  }
  return [...rows].map(([text, tags]) => ({ text, label: [...tags].join(" · ") }));
});
const lexical = computed(() =>
  Object.entries({
    phrases: "常用短语",
    synonyms: "近义词",
    antonyms: "反义词",
    related_words: "相关词",
  })
    .map(([key, label]) => ({
      label,
      words: (props.entry.learning?.lexical?.[key] || []).map(lexicalText).filter(Boolean),
    }))
    .filter((row) => row.words.length),
);
const articles = computed(() =>
  (props.entry.learning?.mnemonics || []).filter((m) => m.kind !== "memory-hook" && m.content),
);
const tips = computed(() => [
  ...new Set(
    [
      props.entry.memory_hook_zh,
      ...(props.entry.study_notes_zh || []),
      ...(props.entry.learning?.mnemonics || [])
        .filter((m) => m.kind === "memory-hook")
        .map((m) => m.content),
    ].filter((s): s is string => !!s),
  ),
]);
const catalogs = computed(() => [
  ...new Set(
    [
      ...(props.entry.learning?.collections || []).map((item) => props.catalogName?.(item)),
      ...(props.entry.ecdict?.exam_tags || []).map((item) => item.code),
      ...Object.entries(props.entry.ecdict?.frequency_ranks || {}).map(
        ([key, n]) => key.toUpperCase() + " #" + n,
      ),
    ].filter(Boolean),
  ),
]);
</script>
<template>
  <div class="dictionary-entry">
    <section v-if="senses.length" aria-label="逐义释义" data-field="senses">
      <article v-for="(sense, index) in visible" :key="sense.sense_id" class="lm-sense sense-entry">
        <div class="definition"
          ><span class="ordinal">{{ index + 1 }}</span
          ><em v-if="sense.pos">{{ part(sense.pos) }}</em
          ><strong>{{ gloss(sense) }}</strong></div
        >
        <template v-if="has('explanations')">
          <ReadableText
            v-if="sense.learner_explanation_zh && sense.learner_explanation_zh !== gloss(sense)"
            :text="sense.learner_explanation_zh"
          />
          <ReadableText
            v-if="sense.english_gloss && sense.english_gloss !== gloss(sense)"
            class="secondary"
            :text="sense.english_gloss"
          />
        </template>
        <template v-if="has('usage')">
          <ReadableText v-if="sense.usage_note_zh" :text="sense.usage_note_zh" />
          <small v-if="sense.labels?.length || sense.topics?.length">{{
            [...(sense.labels || []), ...(sense.topics || [])].map((x) => x.code).join(" · ")
          }}</small>
        </template>
      </article>
      <button
        v-if="senses.length > count"
        type="button"
        class="reveal"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? "收起义项" : "展开全部 " + senses.length + " 个义项" }}
      </button>
    </section>
    <template v-for="field in sections" :key="field">
      <section v-if="field === 'examples' && examples.length" :data-field="field">
        <h3>词典例句</h3>
        <blockquote v-for="(example, i) in shownExamples" :key="i">
          <small v-if="senses.length > 1"
            >义项 {{ example.index + 1 }} · {{ example.meaning }}</small
          >
          <p lang="en">{{ example.text }}</p>
          <p v-if="example.translation" class="secondary">{{ example.translation }}</p>
        </blockquote>
        <button
          v-if="examples.length > (preview ? 1 : 2)"
          class="reveal"
          type="button"
          :aria-expanded="moreExamples"
          @click="moreExamples = !moreExamples"
          >{{ moreExamples ? "收起例句" : "全部 " + examples.length + " 条例句" }}</button
        >
      </section>
      <section v-else-if="field === 'forms' && forms.length" :data-field="field">
        <h3>词形变化</h3>
        <p
          v-for="form in moreForms ? forms : forms.slice(0, preview ? 1 : 4)"
          :key="form.text"
          class="variant"
          ><strong>{{ form.text }}</strong
          ><small>{{ form.label }}</small></p
        >
        <button
          v-if="forms.length > (preview ? 1 : 4)"
          type="button"
          class="reveal"
          :aria-expanded="moreForms"
          @click="moreForms = !moreForms"
          >{{ moreForms ? "收起词形" : "全部 " + forms.length + " 个词形" }}</button
        >
      </section>
      <section v-else-if="field === 'lexical' && lexical.length" :data-field="field">
        <div v-for="row in lexical" :key="row.label"
          ><h3>{{ row.label }}</h3
          ><p v-for="word in row.words" :key="word">{{ word }}</p></div
        >
      </section>
      <section v-else-if="field === 'memory' && tips.length" :data-field="field">
        <h3>记忆提示</h3>
        <ReadableText v-for="tip in tips" :key="tip" :text="tip" />
      </section>
      <section v-else-if="field === 'articles' && articles.length" :data-field="field">
        <h3>助记文章</h3>
        <div v-for="(item, i) in articles" :key="i"
          ><small>AI 辅助内容 · {{ item.source }}</small
          ><ReadableText :text="item.content"
        /></div>
      </section>
      <section v-else-if="field === 'collections' && catalogs.length" :data-field="field">
        <h3>词书与词频</h3><p>{{ catalogs.join(" · ") }}</p>
      </section>
      <slot v-else-if="field === 'quiz'" name="quiz" />
    </template>
  </div>
</template>
<style scoped>
.dictionary-entry {
  color: var(--text);
  font:
    400 0.9rem/1.6 -apple-system,
    BlinkMacSystemFont,
    system-ui,
    sans-serif;
  overflow-wrap: anywhere;
  min-width: 0;
}
.dictionary-entry > section + section {
  border-top: 1px solid var(--line);
  padding-top: 16px;
  margin-top: 16px;
}
.dictionary-entry h3 {
  margin: 0 0 10px;
  font: 600 0.84rem/1.5 system-ui;
  color: var(--text);
}
.dictionary-entry .sense-entry {
  border: 0;
  padding: 0;
  margin: 0 0 11px;
}
.definition {
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.definition strong {
  font-weight: 550;
}
.definition em {
  font-size: 0.82rem;
  font-style: normal;
  font-weight: 600;
  color: var(--accent);
}
.ordinal {
  color: var(--muted);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  min-width: 1.1em;
}
.dictionary-entry small,
.secondary {
  color: var(--muted);
  font-size: 0.82rem;
}
.dictionary-entry blockquote {
  border-inline-start: 2px solid var(--accent);
  padding: 0 0 0 12px;
  margin: 10px 0 14px;
}
.dictionary-entry p {
  margin: 3px 0;
}
.variant {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: 12px;
}
.dictionary-entry .reveal {
  display: inline-flex;
  align-items: center;
  padding: 3px 0;
  min-height: 28px;
  color: var(--accent);
  background: none;
  border: 0;
  font: 500 0.82rem/1.45 system-ui;
  cursor: pointer;
  text-align: left;
}
.reveal:hover {
  text-decoration: underline;
}
</style>
