<script setup>
import { computed, ref, watch, onBeforeUnmount } from "vue";
import { api } from "../lib/api.js";
import ContextText from "./ContextText.vue";
const props = defineProps({ state: Object });
const emit = defineEmits(["capture"]);
const searchInput = ref(null),
  search = ref(""),
  from = ref(""),
  to = ref(""),
  offset = ref(0),
  rows = ref([]),
  total = ref(0),
  error = ref(""),
  loading = ref(false);
const invalidDates = computed(() => !!from.value && !!to.value && from.value > to.value);
const filtered = computed(() => !!(search.value || from.value || to.value));
let sequence = 0,
  timer;
async function load() {
  if (invalidDates.value) return;
  const ticket = ++sequence;
  loading.value = true;
  try {
    const result = await api.desktopQuery({
      kind: "encounters",
      search: search.value,
      from: from.value,
      to: to.value,
      offset: offset.value,
      limit: 40,
    });
    if (ticket !== sequence) return;
    if (offset.value && offset.value >= result.total) {
      offset.value = Math.max(0, Math.floor((result.total - 1) / 40) * 40);
      if (result.total) return load();
    }
    rows.value = result.encounters;
    total.value = result.total;
    error.value = "";
  } catch (failure) {
    if (ticket === sequence) {
      rows.value = [];
      total.value = 0;
      error.value = failure.message;
    }
  } finally {
    if (ticket === sequence) loading.value = false;
  }
}
function clearFilters() {
  search.value = from.value = to.value = "";
  searchInput.value?.focus();
}
function quick(days) {
  const local = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const start = new Date();
  start.setDate(start.getDate() - days + 1);
  from.value = local(start);
  to.value = local(new Date());
}
watch([search, from, to], () => {
  sequence++;
  offset.value = 0;
  rows.value = [];
  total.value = 0;
  error.value = "";
  loading.value = !invalidDates.value;
  clearTimeout(timer);
  if (loading.value) timer = setTimeout(load, 200);
});
watch(() => props.state, load);
load();
onBeforeUnmount(() => {
  sequence++;
  clearTimeout(timer);
});
</script>
<template>
  <section class="d-page">
    <header class="page-heading">
      <div>
        <h1>遇见记录</h1>
        <p>留住语境，记住每一次重逢。</p>
      </div>
      <button class="button primary" data-guide="capture-open" @click="emit('capture')">
        记录新的遇见
      </button>
    </header>
    <div class="encounter-filters">
      <input
        ref="searchInput"
        v-model="search"
        maxlength="100"
        aria-label="搜索遇见记录"
        placeholder="搜索单词或语境…"
      /><input type="date" v-model="from" aria-label="遇见起始日期" /><input
        type="date"
        v-model="to"
        aria-label="遇见结束日期"
        :aria-invalid="invalidDates"
      /><button class="button small" @click="quick(1)">今天</button
      ><button class="button small" @click="quick(7)">近 7 天</button
      ><button class="text-button" @click="from = to = ''"> 全部时间 </button>
      <button v-if="filtered" class="text-button" @click="clearFilters">清除筛选</button>
    </div>
    <p v-if="invalidDates" role="alert" class="error-banner">开始日期不能晚于结束日期</p>
    <p v-else-if="error" role="alert" class="error-banner"
      >{{ error }}
      <button class="button small" :disabled="loading" @click="load">重试</button>
    </p>
    <ol class="encounter-list" :aria-busy="loading">
      <li v-for="item in rows" :key="item.id">
        <div class="encounter-heading">
          <strong class="encounter-word">{{ item.word }}</strong>
          <time :datetime="item.createdAt">{{
            new Date(item.createdAt).toLocaleString("zh-CN", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })
          }}</time>
        </div>
        <blockquote class="encounter-context">
          <ContextText :text="item.context" :word="item.word" />
        </blockquote>
        <p class="encounter-source muted">
          {{ item.sourceTitle || "手动语境"
          }}<span v-if="item.sourceUrl"> · {{ item.sourceUrl }}</span>
        </p>
      </li>
    </ol>
    <div class="empty" v-if="!rows.length && !loading && !invalidDates && !error">
      <h2>
        {{ filtered ? "没有匹配的遇见" : "下一次遇见，从这里开始" }}
      </h2>
      <p>
        {{
          filtered ? "调整关键词或时间范围再试试。" : "记录阅读中的单词和原句，保留理解它的线索。"
        }}
      </p>
    </div>
    <div v-if="total && !invalidDates && !error" class="pagination">
      <button
        class="button small"
        :disabled="offset === 0 || loading"
        @click="
          offset = Math.max(0, offset - 40);
          load();
        "
      >
        上一页</button
      ><span>{{ total }} 条</span
      ><button
        class="button small"
        :disabled="offset + 40 >= total || loading"
        @click="
          offset += 40;
          load();
        "
      >
        下一页
      </button>
    </div>
  </section>
</template>
