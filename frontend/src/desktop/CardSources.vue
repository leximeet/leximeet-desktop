<script setup lang="ts">
import { computed } from "vue";
import type { CardEntry } from "../lib/card-profile.ts";
const props = defineProps<{ entry: CardEntry; edition?: string }>();
const credits = computed(() =>
  [
    ...new Set(
      (props.entry.senses || [])
        .flatMap((s) => [s.source_ref?.source, ...(s.examples || []).map((item) => item.source)])
        .filter((value) => typeof value === "string" && value),
    ),
  ].join(" · "),
);
</script>
<template>
  <details class="card-credits">
    <summary
      ><h3>来源与审核</h3><span>词遇词典 {{ edition }} · 许可</span></summary
    >
    <p
      >{{ entry.origin === "ecdict-fallback" ? "ECDICT 补充词条" : "整理词条"
      }}{{
        entry.audit_status === "aligned"
          ? " · 已对齐"
          : entry.audit_status
            ? " · " + entry.audit_status
            : ""
      }}</p
    >
    <p v-if="credits">{{ credits }}</p>
    <p
      >主词卡由 open-dictionary、Wiktionary 贡献者及词遇维护者整理，采用 CC BY-SA
      4.0。补充释义、音素和词书来自 ECDICT、WordNet、CMUdict 和 qwerty-learner。AI 辅助文章来自
      DictionaryByGPT4。</p
    >
    <p>各来源许可及音频逐项署名见随包 DATA-LICENSE.md 和音频清单。</p>
  </details>
</template>
<style scoped>
.card-credits {
  border-top: 1px solid var(--line);
  padding: 12px 0 4px;
  margin-top: 18px;
  color: var(--muted);
  font: 400 0.78rem/1.65 system-ui;
  overflow-wrap: anywhere;
}
.card-credits summary {
  cursor: pointer;
}
.card-credits summary h3 {
  display: inline;
  font: 500 0.78rem/1.65 system-ui;
  color: inherit;
  margin-right: 8px;
}
.card-credits summary span {
  display: inline-block;
}
.card-credits p {
  margin: 6px 0;
}
</style>
