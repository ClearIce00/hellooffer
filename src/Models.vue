<script setup lang="ts">
import { web } from './platform';
import { ref } from 'vue';
import { ElSwitch } from 'element-plus/es/components/switch/index.mjs';
import { Plus, Trash2, PlugZap, Check, Eye, EyeOff, Server } from 'lucide-vue-next';
import { endpoint, newModel } from './core';
import { clone, call, toast } from './bridge';
const props = defineProps<{ db: any }>(),
  emit = defineEmits(['refresh']);
const models = ref<any[]>(clone(props.db.models)),
  active = ref(props.db.active);
const form = ref<any>(clone(models.value.find((m) => m.id === active.value) || newModel));
const visible = ref(false),
  busy = ref(false),
  ids = ref<string[]>([]),
  error = ref('');
function select(m: any = newModel) {
  form.value = clone(m);
  visible.value = false;
  ids.value = [];
  error.value = '';
}
async function commit() {
  await call('models', { models: models.value, active: active.value });
  emit('refresh');
}
async function run(op: string) {
  const m = form.value;
  busy.value = true;
  error.value = '';
  try {
    if (!m.base.trim()) throw Error('请填写 API Base URL');
    const { origin } = endpoint(m.base);
    if (op !== 'list' && !m.model.trim()) throw Error('请填写模型名称');
    if (
      !(
        m.temperature >= 0 &&
        m.temperature <= 2 &&
        Number.isInteger(m.max) &&
        m.max >= 64 &&
        m.timeout >= 5 &&
        m.timeout <= 300
      )
    )
      throw Error('请检查温度、最大输出量和超时时间');
    if (!web && !(await chrome.permissions.request({ origins: [origin] })))
      throw Error('需要授权访问所填接口域名');
    if (op === 'list') {
      ids.value = await call('list', { model: m });
      toast('已获取 ' + ids.value.length + ' 个模型');
      return;
    }
    if (op === 'test') {
      toast(await call('test', { model: m }));
      return;
    }
    if (!m.id) m.id = crypto.randomUUID();
    m.name = m.name.trim() || m.model;
    m.needsKey = !!m.key;
    models.value = [...models.value.filter((x) => x.id !== m.id), clone(m)];
    active.value = m.id;
    await commit();
    toast('已保存并设为当前模型');
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function remove() {
  if (!confirm('删除当前配置和密钥？')) return;
  models.value = models.value.filter((m) => m.id !== form.value.id);
  if (active.value === form.value.id) active.value = models.value[0]?.id || '';
  await commit();
  select(models.value.find((m) => m.id === active.value));
}
</script>
<template>
  <div class="stack">
    <div class="row wrap">
      <button v-for="m in models" :class="{ selected: m.id === form.id }" @click="select(m)">
        <Check v-if="active === m.id" />{{ m.name }}</button
      ><button @click="select()"><Plus />新增配置</button>
    </div>
    <form class="card roomy stack" @submit.prevent="run('save')">
      <div class="row">
        <span class="badge"><Server /></span>
        <h2 class="grow">OpenAI 兼容接口</h2>
        <button v-if="form.id" type="button" class="icon" @click="remove" title="删除配置">
          <Trash2 />
        </button>
      </div>
      <label>配置名称<input v-model="form.name" placeholder="如「我的模型」，留空使用模型名" /></label>
      <label
        >API Base URL<input
          v-model.trim="form.base"
          placeholder="https://…/v1"
          @input="
            form.key = '';
            ids = [];
          "
      /></label>
      <small>自动拼接 /chat/completions。更改地址后请重新填写密钥。</small>
      <label
        >API Key
        <div class="row">
          <input
            autocomplete="off"
            :type="visible ? 'text' : 'password'"
            v-model.trim="form.key"
            placeholder="仅无鉴权接口可留空"
          /><button type="button" @click="visible = !visible">
            <EyeOff v-if="visible" /><Eye v-else />
          </button></div
      ></label>
      <label
        >模型名称
        <div class="row">
          <input list="models" v-model.trim="form.model" placeholder="输入或选择模型 ID" /><datalist
            id="models"
          >
            <option v-for="id in ids" :value="id"></option></datalist
          ><button type="button" @click="run('list')" :disabled="busy">获取列表</button>
        </div></label
      >
      <div class="fields">
        <label
          >Temperature<input
            v-model.number="form.temperature"
            type="number"
            step="0.1"
            min="0"
            max="2" /></label
        ><label>最大输出量<input v-model.number="form.max" type="number" min="64" /></label
        ><label>超时（秒）<input v-model.number="form.timeout" type="number" min="5" max="300" /></label>
      </div>
      <div class="row">
        <ElSwitch v-model="form.stream" />流式接收 <span class="push"></span
        ><ElSwitch v-model="form.persist" />在此设备记住密钥
      </div>
      <div class="hint">
        {{
          web
            ? '网页端直连模型服务，需服务商允许当前网页跨域请求。密钥默认仅当前标签页有效。'
            : '密钥默认仅本次浏览器会话有效。'
        }}开启记住密钥后会以明文保存在本机。测试连接会向所填地址发送一条测试消息，可能计费。
      </div>
      <div v-if="error" class="error">{{ error }}</div>
      <div class="row end">
        <button :disabled="busy" type="button" @click="run('test')"><PlugZap />测试连接</button
        ><button :disabled="busy" class="primary">{{ busy ? '处理中…' : '保存并启用' }}</button>
      </div>
    </form>
  </div>
</template>
