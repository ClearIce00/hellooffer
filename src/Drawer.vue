<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Settings2, X, ChevronsRight, Sparkles } from 'lucide-vue-next';
import { call, notice, fail } from './bridge';
import { platform } from './sites';
import Workspace from './Workspace.vue';
const db = ref(),
  opened = ref(false),
  hidden = ref(false),
  selection = ref(''),
  side = ref('right'),
  y = ref(innerHeight * 0.52),
  width = ref(420);
async function refresh() {
  db.value = await call('read');
}
function toggle() {
  hidden.value = false;
  opened.value = !opened.value;
  if (opened.value) refresh().catch(fail);
}
function start(e: PointerEvent, resize = false) {
  const x = e.clientX,
    top = e.clientY,
    old = y.value,
    w = width.value;
  let moved = false;
  const move = (p: PointerEvent) => {
    if (resize) {
      width.value = Math.max(355, Math.min(innerWidth, 670, w + x - p.clientX));
      return;
    }
    if (Math.abs(p.clientX - x) + Math.abs(p.clientY - top) > 4) moved = true;
    if (!moved) return;
    side.value = p.clientX < innerWidth / 2 ? 'left' : 'right';
    y.value = Math.min(innerHeight - 65, Math.max(12, old + p.clientY - top));
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    if (!moved && !resize && e.button === 0) toggle();
    else call('position', { position: { side: side.value, y: y.value, width: width.value } }).catch(fail);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
onMounted(async () => {
  await refresh();
  const pos = db.value.position;
  if (pos) {
    side.value = pos.side;
    y.value = pos.y;
    width.value = pos.width;
  }
  document.addEventListener('selectionchange', () => {
    const s = window.getSelection()?.toString().trim();
    if (s) selection.value = s;
  });
  chrome.runtime.onMessage.addListener((m) => {
    if (m === 'toggle') toggle();
  });
  window.addEventListener('focus', () => refresh().catch(() => {}));
});
</script>
<template>
  <div v-if="db && db.settings[platform()]" class="zl" :class="db.settings.theme">
    <div
      v-if="!opened && !hidden"
      class="float"
      :style="{ [side]: '12px', top: 'min(' + y + 'px, calc(100vh - 64px))' }"
    >
      <button
        class="orb"
        title="HelloOffer · 拖动定位 · Alt+Shift+J"
        @pointerdown.prevent="start($event)"
        @keydown.enter="toggle"
      >
        <Sparkles />
      </button>
      <button class="hide" title="临时隐藏，Alt+Shift+J 恢复" @click="hidden = true"><X /></button>
    </div>
    <aside v-show="opened" class="drawer" :style="{ width: width + 'px' }">
      <div class="grip" @pointerdown.prevent="start($event, true)"></div>
      <div class="bar row">
        <span class="brand"><Sparkles /></span><strong class="grow">HelloOffer</strong
        ><button class="icon" @click="call('open', { page: 'settings' })" title="设置">
          <Settings2 /></button
        ><button class="icon" @click="toggle" title="收起"><ChevronsRight /></button>
      </div>
      <div class="scroll">
        <Workspace
          v-if="opened"
          embedded
          :db="db"
          :selection="selection"
          @refresh="refresh"
          @open="(page) => call('open', { page })"
        />
      </div>
      <div class="toast" v-if="notice">{{ notice }}</div>
    </aside>
  </div>
</template>
