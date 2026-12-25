<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search, Star, Trash2, Copy, SendHorizontal, History } from 'lucide-vue-next';
import { modes } from './core';
import { call, copy, formatTime } from './bridge';
const props = defineProps<{ records: any[]; favorites?: boolean; embedded: boolean }>();
const emit = defineEmits(['refresh', 'insert']);
const search = ref('');
const filtered = computed(() =>
  props.records.filter(
    (r) =>
      (!props.favorites || r.star) &&
      [r.job.title, r.job.company, ...r.greetings].join('').includes(search.value.trim()),
  ),
);
async function update(id: string, action: string) {
  if (action !== 'star' && !confirm(action === 'clear' ? '清空所有未收藏记录？' : '删除这条记录？'))
    return;
  await call('record', { id, action });
  emit('refresh');
}
</script>
<template>
  <div class="stack">
    <div class="row">
      <div class="search grow">
        <Search /><input v-model="search" placeholder="搜索职位、公司或招呼语" />
      </div>
      <button v-if="!favorites && records.length" @click="update('', 'clear')">清空未收藏</button>
    </div>
    <div v-if="!filtered.length" class="empty card">
      <History /><strong>{{
        search ? '未找到匹配记录' : favorites ? '还没有收藏' : '还没有生成记录'
      }}</strong>
      <p>生成后可在这里回看和复制。</p>
    </div>
    <article v-for="r in filtered" :key="r.id" class="card">
      <div class="row">
        <b class="grow">{{ r.job.title || '自定义岗位' }}</b
        ><button class="icon" title="收藏整组" @click="update(r.id, 'star')">
          <Star :fill="r.star ? '#ffc043' : 'none'" /></button
        ><button title="删除" class="icon" @click="update(r.id, 'delete')"><Trash2 /></button>
      </div>
      <small>{{ r.job.company }} · {{ modes[r.mode] }} · {{ formatTime(r.time) }}</small>
      <p v-if="r.summary">
        {{ r.summary }} {{ r.advice }}
        {{ r.match?.percent != null ? '匹配度 ' + r.match.percent + '%' : '' }}
      </p>
      <div class="divider" v-for="text in r.greetings">
        <p>{{ text }}</p>
        <div class="row end">
          <button @click="copy(text)"><Copy />复制</button
          ><button v-if="embedded" @click="emit('insert', text, r.job)"><SendHorizontal />填入</button>
        </div>
      </div>
    </article>
  </div>
</template>
