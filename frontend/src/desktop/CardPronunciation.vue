<script setup lang="ts">
import { computed } from "vue";
import { readings, type CardEntry } from "../lib/card-profile.ts";
const props = defineProps<{ entry?: CardEntry | null; fallback?: string; preview?: boolean }>();
defineEmits<{ play: [accent: "us" | "uk"] }>();
const rows = computed(() => readings(props.entry, props.fallback));
const accents = [
  { id: "us", label: "美", name: "美式" },
  { id: "uk", label: "英", name: "英式" },
] as const;
const other = computed(() =>
  rows.value.filter(
    (p) => !["美", "英"].includes(p.label) || rows.value.find((q) => q.label === p.label) !== p,
  ),
);
</script>
<template>
  <div class="phonemes">
    <template v-for="a in accents" :key="a.id">
      <button
        type="button"
        v-if="!preview"
        :aria-label="a.name"
        :title="a.name + '发音'"
        @click="$emit('play', a.id)"
      >
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 7h3l5-4v14l-5-4H3Z" />
          <path d="M14 7q3 3 0 6M16 4q6 6 0 12" /></svg
        >{{ a.label }}
        <span>{{ rows.find((row) => row.label === a.label)?.text }}</span>
      </button>
      <span v-else-if="rows.some((row) => row.label === a.label)"
        >{{ a.label }} {{ rows.find((row) => row.label === a.label)?.text }}</span
      >
    </template>
    <span v-if="other.length && !rows.some((row) => ['美', '英'].includes(row.label))"
      >{{ other[0]?.label }} {{ other[0]?.text }}</span
    >
    <details v-if="other.length && (other.length > 1 || other.length !== rows.length) && !preview">
      <summary>其他读音</summary>
      <p v-for="p in other.slice(other.length === rows.length ? 1 : 0)" :key="p.label + p.text"
        >{{ p.label }} {{ p.text }}</p
      >
    </details>
  </div>
</template>
<style scoped>
.phonemes {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  min-width: 0;
  color: var(--muted);
  font: 400 0.85rem/1.55 system-ui;
  overflow-wrap: anywhere;
}
.phonemes button {
  font: inherit;
  color: var(--accent);
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-height: 30px;
  min-width: 0;
  background: transparent;
  border: 0;
  border-radius: 6px;
  padding: 2px 4px;
  cursor: pointer;
}
.phonemes button:hover {
  background: var(--accent-soft);
}
.phonemes button span {
  color: var(--text);
}
.phonemes svg {
  width: 15px;
  height: 15px;
  flex: none;
}
.phonemes summary {
  font-size: 0.76rem;
  cursor: pointer;
}
</style>
