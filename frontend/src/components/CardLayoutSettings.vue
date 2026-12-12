<script setup>
import { computed, ref, nextTick } from "vue";
import {
  CARD_LEVELS,
  CARD_MODULES,
  dictionarySections,
  groupOf,
  reorder,
  toggleCardSection,
  visibleCardSections,
} from "../lib/card-layout.js";

import CardPreview from "../desktop/CardPreview.vue";
import DictionaryQuiz from "../desktop/DictionaryQuiz.vue";
import { api } from "../lib/api.js";
const preview = ref(null),
  editor = ref(null);
const props = defineProps({ layout: Object, busy: Boolean, perform: Function });
const editing = ref(false);
const draftSections = ref([]);
const activeSections = computed(() => visibleCardSections(props.layout));
const order = (id) => draftSections.value.filter((section) => groupOf(id).includes(section));
const currentLevel = computed(() =>
  props.layout?.level === "rich" ? "complete" : props.layout?.level || "balanced",
);
const draftOrder = computed(() => {
  const all = CARD_MODULES.map((item) => item.id);
  return all.map((id) => {
    const group = groupOf(id);
    if (!group.length) return id;
    const ordered = [...order(id), ...group.filter((item) => !draftSections.value.includes(item))];
    return ordered[group.indexOf(id)];
  });
});
const moduleById = new Map(CARD_MODULES.map((module) => [module.id, module]));
const levelName = computed(
  () => CARD_LEVELS.find((level) => level.id === currentLevel.value)?.name || "适中",
);

async function selectLevel(level) {
  if (props.busy || editing.value) return;
  await props.perform(
    "cardLayout",
    {
      expectedRevision: props.layout?.revision ?? 0,
      level,
      mode: "preset",
      // 切换预设不销毁已保存的自定义排布，之后可以直接切回自定义。
      customSections: [
        ...(props.layout?.customSections || CARD_MODULES.map((module) => module.id)),
      ],
    },
    "词卡等级已保存",
  );
}

async function beginCustom() {
  // 初次自定义从当前所见布局开始；曾保存过自定义时保留原来的编排。
  draftSections.value = props.layout?.customSaved
    ? [...(props.layout.customSections || [])]
    : [...activeSections.value];
  editing.value = true;
  await nextTick();
  editor.value?.scrollIntoView({ block: "nearest" });
  try {
    preview.value = (await api.desktopQuery({ kind: "detail", wordId: "run" }))?.entry;
  } catch {
    preview.value = null;
  }
}

async function saveCustom() {
  const result = await props.perform(
    "cardLayout",
    {
      expectedRevision: props.layout?.revision ?? 0,
      level: props.layout?.level || "balanced",
      mode: "custom",
      customSections: [...draftSections.value],
    },
    "自定义词卡已保存",
  );
  // 冲突或 Core 不可达时保留草稿，用户可以复制当前选择后再处理。
  if (result) editing.value = false;
}
</script>

<template>
  <section class="settings-section card-layout-settings" aria-labelledby="card-layout-title">
    <h2 id="card-layout-title">词卡显示</h2>
    <p class="card-layout-help">选择阅读密度。切换预设会保留已保存的自定义布局。</p>
    <div class="card-level-grid" role="group" aria-label="词卡展示等级">
      <button
        v-for="level in CARD_LEVELS"
        :key="level.id"
        class="card-level-choice"
        :class="{ active: layout?.mode === 'preset' && currentLevel === level.id }"
        :aria-pressed="layout?.mode === 'preset' && currentLevel === level.id"
        :disabled="busy || editing"
        @click="selectLevel(level.id)"
      >
        <strong>{{ level.name }}</strong>
        <small>{{ level.description }}</small>
      </button>
    </div>
    <div class="card-layout-summary">
      <div>
        <strong>当前展示：{{ layout?.mode === "custom" ? "自定义" : levelName }}</strong>
        <p>{{ activeSections.map((id) => moduleById.get(id)?.name).join(" · ") }}</p>
      </div>
      <button v-if="!editing" class="button" :disabled="busy" @click="beginCustom"
        >自定义词卡面板</button
      >
    </div>
    <div
      v-if="editing"
      ref="editor"
      class="card-layout-editor"
      role="region"
      aria-label="自定义词卡面板"
    >
      <p>词头、释义和来源许可始终保留。用方向按钮调整释义页和记录页各自的顺序。</p>
      <div class="card-editor-body">
        <ol>
          <li v-for="id in draftOrder" :key="id" :class="{ muted: !draftSections.includes(id) }">
            <label>
              <input
                type="checkbox"
                :checked="draftSections.includes(id)"
                :disabled="
                  id === 'meaning' ||
                  busy ||
                  (id === 'encounterList' && !draftSections.includes('evidence'))
                "
                :aria-label="`显示${moduleById.get(id).name}`"
                @change="draftSections = toggleCardSection(draftSections, id)"
              />
              <span
                ><strong>{{ moduleById.get(id).name }}</strong></span
              >
            </label>
            <div v-if="groupOf(id).length" class="card-layout-order">
              <button
                type="button"
                :aria-label="`上移${moduleById.get(id).name}`"
                :disabled="busy || !draftSections.includes(id) || order(id).indexOf(id) === 0"
                @click="draftSections = reorder(draftSections, id, -1)"
                >↑</button
              >
              <button
                type="button"
                :aria-label="`下移${moduleById.get(id).name}`"
                :disabled="
                  busy ||
                  !draftSections.includes(id) ||
                  order(id).indexOf(id) === order(id).length - 1
                "
                @click="draftSections = reorder(draftSections, id, 1)"
                >↓</button
              >
            </div>
          </li>
        </ol>
        <CardPreview :sections="dictionarySections(draftSections)" :entry="preview">
          <template #quiz
            ><DictionaryQuiz
              v-if="preview"
              :entry-id="preview.entry_id"
              :questions="preview.learning?.practice?.questions"
          /></template>
          <p class="preview-personal">{{
            draftSections
              .filter((id) => ["evidence", "collections", "reviewSummary", "note"].includes(id))
              .map((id) => moduleById.get(id).name)
              .join(" · ")
          }}</p>
        </CardPreview>
      </div>
      <div class="row card-layout-actions">
        <button class="button primary" :disabled="busy" @click="saveCustom">保存词卡排布</button>
        <button
          class="button"
          :disabled="busy"
          @click="draftSections = [...CARD_LEVELS[1].sections]"
          >恢复适中</button
        >
        <button class="button" :disabled="busy" @click="editing = false">取消</button>
      </div>
    </div>
  </section>
</template>
