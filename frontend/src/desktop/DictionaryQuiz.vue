<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { questionKinds, usableQuestions, type BankQuestion } from "../lib/dictionary-learning.ts";
const props = defineProps<{ entryId: string; questions?: BankQuestion[] }>();
const items = computed(() => usableQuestions(props.questions, props.entryId));
const index = ref(0),
  selected = ref("");
const current = computed(() => items.value[index.value]);
function selectQuestion(next: number) {
  index.value = next;
  selected.value = "";
}
const questionSet = computed(() => JSON.stringify([props.entryId, items.value]));
watch(questionSet, () => selectQuestion(0));
</script>
<template>
  <details v-if="current" class="dictionary-quiz" :key="entryId">
    <summary>词条自测 · {{ items.length }} 题</summary>
    <div class="quiz-nav">
      <span>{{ index + 1 }} / {{ items.length }} · {{ questionKinds[current.kind] }}</span>
      <button v-if="index > 0" type="button" @click="selectQuestion(index - 1)">上一题</button>
      <button v-if="index < items.length - 1" type="button" @click="selectQuestion(index + 1)"
        >下一题</button
      >
      <button v-if="selected" type="button" @click="selected = ''">再做一次</button>
    </div>
    <p>{{ current.prompt }}</p>
    <div class="quiz-options">
      <button
        v-for="choice in current.choices"
        :key="choice.id"
        type="button"
        :disabled="!!selected"
        :class="{ correct: selected && current.answer.choice_ids.includes(choice.id) }"
        @click="selected = choice.id"
        >{{ choice.id }} · {{ choice.text }}</button
      >
    </div>
    <p v-if="selected" role="status">
      <strong
        >{{ current.answer.choice_ids.includes(selected) ? "答对了" : "正确答案" }} ·
        {{ current.answer.text }}</strong
      ><br />{{ current.answer.explanation_zh }}
    </p>
  </details>
</template>
<style scoped>
.dictionary-quiz {
  margin: 0.8rem 0;
}
.dictionary-quiz summary {
  cursor: pointer;
  font-weight: 600;
}
.quiz-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5em;
  margin-top: 0.6rem;
  font-size: 0.9em;
}
.quiz-options {
  display: grid;
  gap: 0.35em;
}
.dictionary-quiz button {
  color: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 0.35em;
  padding: 0.3em 0.55em;
  text-align: start;
  cursor: pointer;
}
.quiz-options button:disabled {
  opacity: 0.7;
  cursor: default;
}
.quiz-options .correct:disabled {
  font-weight: 700;
  opacity: 1;
}
</style>
