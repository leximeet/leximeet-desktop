<script setup lang="ts">
import { summary, type CardEntry } from "../lib/card-profile.ts";
import CardPronunciation from "./CardPronunciation.vue";
import DictionaryEntry from "./DictionaryEntry.vue";
import CardSources from "./CardSources.vue";
defineProps<{ entry?: CardEntry | null; sections: readonly string[] }>();
</script>
<template>
  <aside class="card-preview" aria-label="词卡预览" tabindex="0">
    <small>实时预览 · 公共词典</small>
    <template v-if="entry">
      <h3>{{ entry.headword }}</h3>
      <CardPronunciation v-if="sections.includes('pronunciations')" :entry="entry" preview />
      <p v-if="!entry.senses?.length">{{ summary(entry) }}</p>
      <DictionaryEntry :entry="entry" :sections="sections" preview
        ><template #quiz><slot name="quiz" /></template
      ></DictionaryEntry>
      <CardSources :entry="entry" />
    </template>
    <p v-else>当前没有可预览的本地词条。</p>
    <slot />
  </aside>
</template>
<style scoped>
.card-preview {
  box-sizing: border-box;
  overflow: auto;
  min-width: 0;
  padding: 16px;
  max-height: min(48vh, 440px);
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.card-preview > small {
  font: 500 0.76rem/1.5 system-ui;
  color: var(--muted);
}
.card-preview > h3 {
  font: 650 1.45rem/1.3 system-ui;
  margin: 8px 0;
  overflow-wrap: anywhere;
}
.card-preview .dictionary-entry {
  margin-top: 10px;
}
</style>
