<script setup lang="ts">
import type { PronunciationHint } from "../lib/dictionary-learning.ts";
defineProps<{ hint?: PronunciationHint }>();
</script>
<template>
  <div v-if="hint?.text" class="pronunciation-hint" aria-label="汉字近似读音">
    <span class="hint-label">近似读音</span>
    <span v-for="(part, i) in hint.text.split('·')" :key="i"
      ><span v-if="i" aria-hidden="true">·</span
      ><strong v-if="hint.stress?.includes(i + 1)">{{ part }}</strong
      ><template v-else>{{ part }}</template></span
    >
    <small v-if="hint.tip">{{ hint.tip }}</small>
  </div>
</template>
<style scoped>
.pronunciation-hint {
  margin: 0.4rem 0;
  line-height: 1.65;
}
.hint-label {
  margin-right: 0.5em;
  font-size: 0.82em;
  opacity: 0.75;
}
.pronunciation-hint small {
  display: block;
  opacity: 0.82;
}
</style>
