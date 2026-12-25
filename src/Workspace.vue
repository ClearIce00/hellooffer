<script setup lang="ts">
import { web, events } from './platform';
import { opening, closing } from './core';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  WandSparkles,
  RefreshCw,
  BriefcaseBusiness,
  ChevronDown,
  SlidersHorizontal,
  Sparkles,
  Star,
  Copy,
  SendHorizontal,
  Square,
  FileUser,
  ChartNoAxesColumn,
  History as HistoryIcon,
  ScanText,
  ArrowUpRight,
  UserRound,
  PenLine,
  Check,
} from 'lucide-vue-next';
import { modes, styles, type Mode, type Job } from './core';
import { identify, online, fill } from './sites';
import { call, clone, toast, copy, fail } from './bridge';
import History from './History.vue';
const props = defineProps<{ db: any; embedded: boolean; selection?: string }>();
const emit = defineEmits(['refresh', 'open']);
const tab = ref('招呼语'),
  prefs = ref(clone(props.db.settings.prefs)),
  mode = ref<Mode>(props.db.settings.mode),
  resumeId = ref(props.db.settings.resumeId || props.db.resumes[0]?.id || '');
const blank = () => ({ title: '', company: '', detail: '', key: 'manual' });
const job = ref<Job>(props.embedded ? identify() : blank());
let pageKey = job.value.key,
  serial = 0;
const busy = ref(false),
  result = ref<any>(),
  analysis = ref<any>(),
  edit = ref(-1),
  progress = ref(0),
  show = ref(!job.value.detail),
  err = ref(''),
  rid = ref('');
const analyzing = ref(false);
const repeated = computed(() =>
  props.db.records.some(
    (r: any) =>
      r.job.detail === job.value.detail &&
      r.job.title === job.value.title &&
      r.job.company === job.value.company,
  ),
);
function sync(force = false) {
  const next = identify();
  if (force || pageKey !== next.key) {
    pageKey = next.key;
    job.value = next;
    show.value = !next.detail;
    if (force) toast(next.detail ? '已更新职位信息' : '暂未识别到岗位，可选中文本或手动输入');
  }
}
let timer: number;
function listen(m: any) {
  if (m.requestId === rid.value && m.progress) progress.value = m.progress;
}
onMounted(() => {
  if (web) events.add(listen);
  else chrome.runtime.onMessage.addListener(listen);
  if (props.embedded) timer = window.setInterval(() => sync(), 1500);
});
onUnmounted(() => {
  clearInterval(timer);
  if (web) events.delete(listen);
  else chrome.runtime.onMessage.removeListener(listen);
  stop();
});
function stop() {
  serial++;
  if (busy.value) call('abort').catch(fail);
  busy.value = false;
}
function clear() {
  stop();
  result.value = analysis.value = null;
  err.value = '';
  edit.value = -1;
}
watch([mode, resumeId], () => {
  clear();
  call('mode', { mode: mode.value, resumeId: resumeId.value }).catch(fail);
});
watch(job, clear, { deep: true });
watch(() => props.db.modelName, clear);
watch(
  () => props.db.settings.prefs,
  (p, old) => {
    if (JSON.stringify(p) !== JSON.stringify(old)) prefs.value = clone(p);
  },
);
watch(
  () => props.db.revision,
  () => {
    if (mode.value !== 'job') clear();
  },
);
watch(
  () => props.db.settings.profile,
  () => {
    if (mode.value === 'profile') clear();
  },
);
watch(
  () => props.db.resumes,
  (items) => {
    if (!items.some((r: any) => r.id === resumeId.value))
      resumeId.value = props.db.settings.resumeId || items[0]?.id || '';
  },
);
async function generate(force = false, i = -1, adjust = '', kind: 'greet' | 'analysis' = 'greet') {
  if (busy.value) return;
  analyzing.value = kind === 'analysis';
  if (props.embedded && identify().key !== pageKey) {
    sync();
    toast('职位已更新，请核对后再操作');
    return;
  }
  if (!props.db.ready && import.meta.env.MODE !== 'demo') return emit('open', 'models');
  if (!(job.value.detail.trim() || job.value.title.trim())) {
    show.value = true;
    err.value = '请填写职位名称或职位介绍';
    return;
  }

  const id = ++serial;
  busy.value = true;
  err.value = '';
  progress.value = 0;
  rid.value = crypto.randomUUID();
  try {
    const p = clone(prefs.value);
    let rewrite;
    if (i >= 0) {
      p.count = 1;
      p.combine = false;
      rewrite = adjust + '。原句：' + result.value.greetings[i];
    }
    const row = await call('generate', {
      kind,
      job: job.value,
      prefs: p,
      mode: mode.value,
      resumeId: resumeId.value,
      force,
      rewrite,
      requestId: rid.value,
    });
    if (serial !== id) return;
    if (kind === 'greet') {
      if (i >= 0) {
        result.value.greetings[i] = row.greetings[0];
        await saveEdit();
      } else {
        result.value = row;
        edit.value = -1;
      }
    }
    if (row.summary || row.match || row.advice) analysis.value = row;
    if (row.cached) toast('已复用同一配置的历史结果，重新生成可获取新内容');
    emit('refresh');
  } catch (e: any) {
    if (id === serial) err.value = e.message;
  } finally {
    if (serial === id) busy.value = false;
  }
}
async function saveEdit() {
  edit.value = -1;
  await call('record', { action: 'edit', id: result.value.id, greetings: result.value.greetings });
  emit('refresh');
}
async function star() {
  await call('record', { action: 'star', id: result.value.id });
  result.value.star = !result.value.star;
  emit('refresh');
}
function insert(text: string, source?: Job) {
  try {
    const key = identify().key;
    if (source && source.key !== key) {
      if (job.value.title || job.value.detail) throw Error('职位已变化，已阻止填入。请核对后复制使用');
      if (
        !confirm(
          '聊天页无法核实职位。请确认当前会话对应 ' +
            (source.company || '') +
            ' ' +
            (source.title || '该历史记录') +
            '，继续填入？',
        )
      )
        return;
    } else if (!source && key !== pageKey) throw Error('职位已变化，请重新生成');
    if (fill(text, key)) toast('已填入，请核对后手动发送');
  } catch (e) {
    fail(e);
  }
}
async function importResume(selected: boolean) {
  try {
    if (!confirm('确认导入本人的简历文字到本地编辑页？请先检查所选内容。')) return;
    await call('import', { body: selected ? props.selection : online() });
  } catch (e) {
    fail(e);
  }
}
</script>
<template>
  <section class="stack">
    <div v-if="embedded" class="tabs">
      <button
        v-for="(name, i) in ['招呼语', '历史记录']"
        :class="{ active: tab === name }"
        @click="tab = name"
      >
        <component :is="[WandSparkles, HistoryIcon][i]" />{{ name }}
      </button>
    </div>
    <History
      v-if="tab === '历史记录'"
      :records="db.records"
      embedded
      @insert="insert"
      @refresh="emit('refresh')"
    />
    <template v-else>
      <article class="card stack">
        <div class="row">
          <span class="badge"><BriefcaseBusiness /></span>
          <div class="grow">
            <b>{{ job.title || '职位信息' }}</b
            ><small v-if="job.company">{{ job.company }}</small>
          </div>
          <span v-if="repeated" class="tag">曾生成</span
          ><button v-if="embedded" class="icon" title="重新识别" @click="sync(true)"><RefreshCw /></button
          ><button class="text" @click="show = !show">
            {{ show ? '收起' : '查看全文' }}<ChevronDown />
          </button>
        </div>
        <template v-if="show">
          <div class="row">
            <input v-model="job.title" placeholder="职位名称" maxlength="150" /><input
              v-model="job.company"
              placeholder="公司名称（选填）"
              maxlength="120"
            />
          </div>
          <textarea
            v-model="job.detail"
            :rows="embedded ? 5 : 7"
            placeholder="在这里粘贴岗位职责、任职要求等信息…"
          ></textarea>
          <div class="row">
            <button v-if="embedded" :disabled="!selection" @click="job.detail = selection!">
              <ScanText />使用网页选中文字</button
            ><small class="push">{{ job.detail.length }} 字</small>
          </div>
        </template>
        <p v-else class="clamp">{{ job.detail }}</p>
        <div class="row">
          <small class="grow"
            >{{ show ? '分析使用上方完整内容' : '已识别 ' + job.detail.length + ' 字' }} ·
            {{ modes[mode] }}</small
          >
          <button v-if="busy && analyzing" @click="stop"><Square />停止分析</button>
          <button
            v-else
            class="selected"
            :disabled="busy"
            @click="generate(!!analysis, -1, '', 'analysis')"
          >
            <ChartNoAxesColumn />{{ analysis ? '重新分析' : '岗位分析' }}
          </button>
        </div>
        <div v-if="err && analyzing" class="error">{{ err }}</div>
      </article>
      <article v-if="analysis" class="card stack">
        <div class="row">
          <b class="grow">岗位分析</b
          ><b class="accent" v-if="analysis.match?.percent != null"
            >{{ analysis.match.percent }}% ·
            {{
              analysis.match.percent >= 90
                ? '非常匹配'
                : analysis.match.percent >= 80
                  ? '高度匹配'
                  : analysis.match.percent >= 70
                    ? '比较匹配'
                    : analysis.match.percent >= 60
                      ? '一般匹配'
                      : '匹配度较低'
            }}</b
          >
        </div>
        <progress
          v-if="analysis.match?.percent != null"
          max="100"
          :value="analysis.match.percent"
        ></progress>
        <p>{{ analysis.summary }}</p>
        <div class="hint" v-if="analysis.advice">{{ analysis.advice }}</div>
        <details v-if="analysis.match">
          <summary>查看评分依据</summary>
          <div v-for="row in analysis.match.rows" class="divider">
            <div class="row">
              <b class="grow">{{ row.name }} · 权重 {{ row.weight }}</b
              ><span class="tag">{{ row.status }}</span>
            </div>
            <p>{{ row.requirement }}</p>
            <small v-if="row.evidence">简历原文 · {{ row.evidence }}</small>
          </div>
          <small
            >无可核实要求的维度不计入总权重。符合得全分，部分符合得一半，未体现及不符合得零分。仅供参考。</small
          >
        </details>
      </article>
      <article class="card stack">
        <div class="row">
          <b class="grow">使用哪些信息</b
          ><button class="text" @click="emit('open', 'resumes')">管理简历<ArrowUpRight /></button>
        </div>
        <div class="segments">
          <button v-for="(label, id) in modes" :class="{ active: mode === id }" @click="mode = id">
            {{ label }}
          </button>
        </div>
        <small v-if="mode === 'job'">仅使用岗位信息和本次要求，不读取个人资料。</small>
        <template v-if="mode === 'resume'">
          <select v-if="db.resumes.length" v-model="resumeId">
            <option v-for="r in db.resumes" :value="r.id">{{ r.name }}</option>
          </select>
          <button v-else @click="emit('open', 'resumes')"><FileUser />上传 PDF 或添加简历</button>
        </template>
        <button v-if="mode === 'profile'" @click="emit('open', 'resumes')">
          <UserRound />{{ db.settings.profile ? '已选择简要信息 · 查看' : '填写个人简要信息' }}
        </button>
        <div v-if="embedded && mode === 'resume'" class="row wrap">
          <button @click="importResume(false)">读取在线简历</button
          ><button @click="importResume(true)" :disabled="!selection">导入选区</button>
        </div>

        <div class="fields">
          <label
            >表达风格<select v-model="prefs.style">
              <option v-for="s in styles">{{ s }}</option>
            </select></label
          >
          <label>总字数上限<input type="number" min="80" max="500" v-model.number="prefs.limit" /></label>
          <label
            >生成数量<select v-model.number="prefs.count">
              <option v-for="n in 5" :value="n">{{ n }} 条</option>
            </select></label
          >
        </div>
        <textarea
          rows="2"
          placeholder="额外要求（选填），例如突出与岗位要求相关的项目成果"
          v-model="prefs.extra"
          maxlength="1000"
        ></textarea>
        <details>
          <summary><SlidersHorizontal />更多偏好</summary>
          <small>固定格式 · {{ opening }}【自荐正文】。{{ closing }}</small>
          <div class="row wrap">
            <label
              v-for="(v, k) in {
                company: '公司名',
                years: '工作年限',
                availability: '到岗时间',
                combine: '同时分析岗位',
              }"
              ><input type="checkbox" v-model="prefs[k]" />{{ v }}</label
            >
          </div>
          <select v-if="db.settings.prompts.length" v-model="prefs.template">
            <option value="">不使用模板</option>
            <option v-for="p in db.settings.prompts" :value="p.text">{{ p.name }}</option>
          </select>
          <textarea rows="2" v-model="prefs.template" placeholder="自定义提示词（可选）"></textarea>
        </details>
        <small v-if="db.ready"
          >将向 {{ db.modelName }} 发送岗位{{
            mode === 'job' ? '' : '和所选个人资料'
          }}。请先核对敏感信息。</small
        >
        <div class="error" v-if="err && !analyzing">{{ err }}</div>
        <button
          class="primary large"
          v-if="!busy"
          :disabled="prefs.limit < 80 || prefs.limit > 500"
          @click="generate(!!result)"
        >
          <Sparkles />{{ !db.ready ? '配置 AI 接口' : result ? '重新生成' : '生成打招呼语' }}
        </button>
        <button v-else class="large" @click="stop">
          <Square />停止{{ analyzing ? '分析' : '生成' }}
          {{ progress ? ' · 已接收 ' + progress + ' 字符' : '' }}
        </button>
      </article>

      <template v-if="result">
        <div class="row">
          <b class="grow">生成结果 · {{ result.greetings.length }} 条</b
          ><button v-if="db.settings.saveHistory" @click="star">
            <Star :fill="result.star ? '#ffc043' : 'none'" />收藏本组
          </button>
        </div>
        <article v-for="(text, i) in result.greetings" class="card stack">
          <div class="row">
            <b class="grow">方案 {{ Number(i) + 1 }}</b
            ><small :class="{ warn: text.length > prefs.limit }"
              >{{ text.length }} 字{{ text.length > prefs.limit ? ' · 超出建议长度' : '' }}</small
            >
          </div>
          <textarea v-if="edit === i" v-model="result.greetings[i]" rows="5"></textarea>
          <p v-else class="quote">{{ text }}</p>
          <div class="row wrap">
            <button v-if="edit === i" @click="saveEdit"><Check />完成</button
            ><button v-else @click="edit = Number(i)"><PenLine />编辑</button
            ><select
              class="mini"
              :disabled="busy"
              @change="
                (e: any) => {
                  generate(true, Number(i), e.target.value);
                  e.target.selectedIndex = 0;
                }
              "
            >
              <option disabled selected>优化</option>
              <option v-for="v in ['重新生成', '更简短', '更自然', '更专业', '突出优势']">
                {{ v }}
              </option></select
            ><button class="push" @click="copy(text)"><Copy />复制</button
            ><button v-if="embedded" class="primary" @click="insert(text)"><SendHorizontal />填入</button>
          </div>
        </article>
      </template>
    </template>
  </section>
</template>
