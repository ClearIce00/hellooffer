<script setup lang="ts">
import { web } from './platform';
import { opening, closing } from './core';
import { computed, ref, onMounted } from 'vue';
import {
  LayoutDashboard,
  Files,
  Blocks,
  SlidersHorizontal,
  NotebookPen,
  History as Clock,
  Star,
  Settings2,
  ShieldCheck,
  Info,
  ArrowUpRight,
  Plus,
  Upload,
  Check,
  Trash2,
  FileText,
  ChevronRight,
  PanelRightOpen,
  MessageCircleMore,
  Sparkles,
  CheckCircle2,
  Circle,
  ExternalLink,
} from 'lucide-vue-next';
import { ElSwitch } from 'element-plus/es/components/switch/index.mjs';
import { call, toast, notice, clone, fail } from './bridge';
import { styles, defaults, clean } from './core';
import { readPdf } from './pdf';
import Workspace from './Workspace.vue';
import Models from './Models.vue';
import History from './History.vue';
const nav: any = {
  work: [
    '工作台',
    LayoutDashboard,
    web ? '粘贴职位介绍，结合你的经历撰写自荐语。' : '在这里输入岗位，或直接在招聘网站上使用悬浮助手。',
  ],
  resumes: ['简历管理', Files, '管理本地简历和简要信息。仅在选择对应模式后使用。'],
  models: ['AI 模型', Blocks, '连接你选择的模型服务。'],
  prefs: ['生成偏好', SlidersHorizontal, '设置下次生成使用的默认参数。'],
  templates: ['提示词模板', NotebookPen, '在助手的更多偏好中选用模板。'],
  history: ['历史记录', Clock, '保留最近 100 组记录和所有收藏。'],
  favorites: ['我的收藏', Star, '回看收藏的招呼语和分析。'],
  settings: ['通用设置', Settings2, '自定义显示方式和支持的网站。'],
  privacy: ['隐私与数据', ShieldCheck, '管理本机存储的数据。'],
  about: ['关于 HelloOffer', Info, 'HelloOffer · 1.3.0'],
};
const page = ref(Object.hasOwn(nav, location.hash.slice(1)) ? location.hash.slice(1) : 'work'),
  db = ref<any>(),
  s = ref<any>(),
  resumes = ref<any[]>([]),
  draft = ref({ id: '', name: '', body: '' }),
  busy = ref(false),
  name = ref(''),
  text = ref(''),
  pdfInput = ref<HTMLInputElement>(),
  err = ref('');
function go(p: string) {
  page.value = p;
  location.hash = p;
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  if (Object.hasOwn(nav, location.hash.slice(1))) page.value = location.hash.slice(1);
});
async function refresh() {
  const next = await call('read');
  db.value = next;
  s.value = clone(next.settings);
  resumes.value = clone(next.resumes);
  if (next.draft) {
    draft.value = { id: '', name: '在线简历', body: next.draft };
    go('resumes');
    toast('已导入文字，请核对后保存');
  }
}
onMounted(refresh);
async function save() {
  const { settings } = await call('read');
  if (s.value.resumeId === db.value.settings.resumeId) s.value.resumeId = settings.resumeId;
  s.value.mode = settings.mode;
  await call('save', { settings: s.value, resumes: resumes.value });
  await refresh();
  toast('已保存到本机');
}
function edit(r = { id: '', name: '', body: '' }) {
  draft.value = clone(r);
}
async function upload(f?: File) {
  if (!f) return;
  busy.value = true;
  err.value = '';
  try {
    const body = await readPdf(f);
    edit({ id: '', name: f.name.replace(/\.pdf$/i, ''), body });
    toast('解析完成，请检查文字顺序并保存');
  } catch (e: any) {
    err.value = e.message;
  } finally {
    busy.value = false;
    if (pdfInput.value) pdfInput.value.value = '';
  }
}
async function organize() {
  if (!db.value.ready) return toast('请先保存简历并配置 AI 模型，避免未保存的文字丢失');
  if (!confirm('将当前简历脱敏后发给所选 AI 模型整理，确认继续？')) return;
  busy.value = true;
  try {
    const out = await call('organize', { kind: 'organize', body: draft.value.body });
    if (confirm('用整理结果替换编辑框文字？保存后才会更新本地简历。\n\n' + out.body.slice(0, 320)))
      draft.value.body = out.body;
  } finally {
    busy.value = false;
  }
}
async function saveResume() {
  const d = draft.value;
  if (!d.name.trim() || !d.body.trim()) return toast('请填写简历名称和正文');
  if (!d.id) d.id = crypto.randomUUID();
  resumes.value = [clone(d), ...resumes.value.filter((r) => r.id !== d.id)];
  if (!s.value.resumeId) s.value.resumeId = d.id;
  await save();
}
async function remove(r: any) {
  if (!confirm('删除这份本地简历？历史生成内容仍会保留。')) return;
  resumes.value = resumes.value.filter((x) => x.id !== r.id);
  if (s.value.resumeId === r.id) s.value.resumeId = resumes.value[0]?.id || '';
  if (draft.value.id === r.id) edit();
  await save();
}
function exportConfig() {
  const { theme, boss, zl, prefs, prompts, saveHistory } = s.value;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ theme, boss, zl, prefs, prompts, saveHistory }, null, 2)], {
      type: 'application/json',
    }),
  );
  a.download = 'hellooffer-settings.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
async function restore(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file || file.size > 200000) return toast('请选取小于 200 KB 的配置文件');
  const obj = JSON.parse(await file.text());
  if (
    !['light', 'dark'].includes(obj.theme) ||
    !Array.isArray(obj.prompts) ||
    !obj.prompts.every((p: any) => typeof p.name === 'string' && typeof p.text === 'string') ||
    !Object.keys(defaults.prefs).every(
      (k) => typeof obj.prefs?.[k] === typeof (defaults.prefs as any)[k],
    ) ||
    !['boss', 'zl', 'saveHistory'].every((k) => typeof obj[k] === 'boolean')
  )
    return toast('配置格式无效');
  if (confirm('确认覆盖主题、网站开关、历史偏好、提示词和生成设置？')) {
    for (const k of ['theme', 'boss', 'zl', 'prefs', 'prompts', 'saveHistory']) s.value[k] = obj[k];
    await save();
  }
}
async function wipe() {
  if (confirm('确定清除本机全部简历、模型、密钥、历史和偏好？此操作无法撤销。')) {
    await call('wipe');
    location.reload();
  }
}
const count = computed(() => db.value.records.filter((r: any) => r.star).length);
const demo = import.meta.env.MODE === 'demo';
</script>
<template>
  <div v-if="db" class="zl shell" :class="s.theme">
    <nav>
      <div class="logo row"><img :src="'32.png'" alt="" />HelloOffer</div>
      <template v-for="([label, Icon], key) in nav">
        <small v-if="['work', 'prefs', 'settings'].includes(String(key))" class="group">{{
          key === 'work' ? '求职助手' : key === 'prefs' ? '内容管理' : '应用'
        }}</small>
        <button :class="{ current: page === key }" @click="go(String(key))">
          <component :is="Icon" />{{ label
          }}<span v-if="key === 'favorites' && count" class="push">{{ count }}</span>
        </button>
      </template>
      <div class="foot row"><ShieldCheck />数据保存在本机</div>
    </nav>
    <main>
      <header class="row">
        <div class="grow">
          <h1>{{ nav[page][0] }}</h1>
          <p>{{ nav[page][2] }}</p>
        </div>
        <button class="status" @click="go('models')">
          <i :class="{ ok: db.ready }"></i>{{ demo ? '开发演示' : db.ready ? db.modelName : '未配置模型'
          }}<ChevronRight />
        </button>
      </header>
      <div class="desk" v-show="page === 'work'">
        <Workspace :db="db" :embedded="false" @open="go" @refresh="refresh" />
        <div class="rail stack">
          <article class="card highlight stack">
            <div class="row">
              <span class="badge"><PanelRightOpen /></span>
              <h2>{{ web ? '从职位介绍开始' : '在招聘网站使用' }}</h2>
            </div>
            <p v-if="web">复制职位描述和任职要求，粘贴到工作台。生成后复制自荐语，回到招聘网站发送。</p>
            <p v-else>进入职位详情页，点击页面边缘的星形按钮，直接读取岗位。</p>
            <div v-if="!web" class="row"><kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>J</kbd></div>
            <a href="https://www.zhipin.com/" target="_blank" rel="noreferrer"
              >BOSS 直聘<ArrowUpRight
            /></a>
            <a href="https://www.zhaopin.com/" target="_blank" rel="noreferrer"
              >智联招聘<ArrowUpRight
            /></a>
          </article>
          <article class="card stack">
            <h2>快速开始</h2>
            <button class="line" @click="go('models')">
              <CheckCircle2 v-if="db.ready" /><Circle v-else />连接 AI 模型<ChevronRight class="push" />
            </button>
            <button class="line" @click="go('resumes')">
              <CheckCircle2 v-if="resumes.length" /><Circle v-else />添加简历 <small>可选</small
              ><ChevronRight class="push" />
            </button>
            <button class="line" @click="go('prefs')">
              <SlidersHorizontal />设置默认偏好<ChevronRight class="push" />
            </button>
          </article>
          <article class="card stack">
            <h2>使用统计</h2>
            <div class="row">
              <div class="grow">
                <strong>{{ db.stats?.calls || 0 }}</strong
                ><small>模型调用</small>
              </div>
              <div class="grow">
                <strong>{{ db.stats?.tokens || 0 }}</strong
                ><small>已报告 Token</small>
              </div>
            </div>
          </article>
        </div>
      </div>
      <section class="narrow stack" v-if="page !== 'work'">
        <Models v-if="page === 'models'" :db="db" @refresh="refresh" />
        <template v-if="page === 'resumes'">
          <div class="card stack roomy">
            <div class="row">
              <h2 class="grow">我的简历 · {{ resumes.length }}</h2>
              <button @click="edit()"><Plus />新建</button>
            </div>
            <div v-for="r in resumes" class="row">
              <button class="line grow" @click="edit(r)"><FileText />{{ r.name }}</button
              ><span class="tag" v-if="r.id === s.resumeId">默认</span
              ><button
                class="text"
                v-else
                @click="
                  s.resumeId = r.id;
                  save();
                "
              >
                设为默认</button
              ><button class="icon" @click="remove(r)" title="删除"><Trash2 /></button>
            </div>
            <input
              hidden
              type="file"
              ref="pdfInput"
              accept=".pdf"
              @change="upload(pdfInput?.files?.[0])"
            />
            <button
              class="drop"
              :disabled="busy"
              @dragover.prevent
              @drop.prevent="upload($event.dataTransfer?.files[0])"
              @click="pdfInput?.click()"
            >
              <Upload />{{ busy ? '处理中…' : '点击或拖入 PDF · 仅在本机解析' }}
            </button>
            <div v-if="web" class="hint">上传 PDF 或将在线简历正文粘贴到下方，保存后可在工作台关联。</div>
            <div v-else class="hint">
              导入在线简历时，先在
              <a href="https://www.zhipin.com/" target="_blank" rel="noreferrer">BOSS 直聘</a> 或
              <a href="https://www.zhaopin.com/" target="_blank" rel="noreferrer">智联招聘</a>
              打开本人简历，展开助手并选择「关联简历」，点击「读取在线简历」或「导入选区」。
            </div>
            <div v-if="err" class="error">{{ err }}</div>
            <label>简历名称<input placeholder="例如 前端开发" v-model="draft.name" /></label>
            <label
              >简历正文<textarea
                rows="10"
                v-model="draft.body"
                placeholder="粘贴简历，或核对上方导入的内容…"
              ></textarea>
            </label>
            <div class="row wrap">
              <button @click="draft.body = clean(draft.body)">过滤联系方式</button
              ><button :disabled="!draft.body || busy" @click="organize"><Sparkles />AI 整理</button
              ><button :disabled="busy" class="primary push" @click="saveResume">保存简历</button>
            </div>
          </div>
          <div class="card roomy stack">
            <h2>简要信息</h2>
            <p>独立于简历保存，仅在「简要信息」模式中使用。</p>
            <textarea
              rows="4"
              v-model="s.profile"
              placeholder="如工作年限、技能、个人优势、到岗时间等"
            ></textarea
            ><button class="primary push" @click="save">保存简要信息</button>
          </div>
        </template>
        <div v-if="page === 'prefs'" class="card roomy stack">
          <h2>默认生成参数</h2>
          <div class="fields">
            <label
              >表达风格<select v-model="s.prefs.style">
                <option v-for="item in styles">{{ item }}</option>
              </select></label
            ><label
              >总字数上限<input type="number" v-model.number="s.prefs.limit" min="80" max="500" /></label
            ><label
              >生成数量<select v-model.number="s.prefs.count">
                <option v-for="n in 5" :value="n">{{ n }} 条</option>
              </select></label
            >
          </div>
          <div
            v-for="(v, k) in {
              company: '提及公司名称',
              years: '提及工作年限',
              availability: '提及到岗时间',
              combine: '生成时同时分析岗位',
            }"
            class="row"
          >
            {{ v }}<ElSwitch class="push" v-model="s.prefs[k]" />
          </div>
          <small>固定格式 · {{ opening }}【岗位与经验对照】。{{ closing }}</small
          ><label>额外要求<textarea v-model="s.prefs.extra" rows="3"></textarea></label>
          <label
            >默认提示词<select v-model="s.prefs.template">
              <option value="">无</option>
              <option v-for="p in s.prompts" :value="p.text">{{ p.name }}</option>
            </select></label
          >
          <button
            class="primary push"
            :disabled="s.prefs.limit < 80 || s.prefs.limit > 500"
            @click="save"
          >
            保存偏好
          </button>
        </div>
        <div v-if="page === 'templates'" class="card roomy stack">
          <h2>我的模板</h2>
          <p>模板将随生成请求发送给模型，请勿填写密钥或私人信息。</p>
          <div class="divider stack" v-for="(p, i) in s.prompts">
            <input v-model="p.name" /><textarea v-model="p.text"></textarea>
            <div class="row end">
              <button
                @click="
                  s.prompts.splice(i, 1);
                  save();
                "
              >
                删除</button
              ><button @click="save">保存修改</button>
            </div>
          </div>
          <input v-model="name" placeholder="模板名称" /><textarea
            v-model="text"
            rows="5"
            placeholder="例如：结合岗位职责推荐我的简历，重点写与岗位相关的项目成果。"
          ></textarea>
          <button
            class="primary push"
            :disabled="!name.trim() || !text.trim()"
            @click="
              s.prompts.push({ name, text });
              name = text = '';
              save();
            "
          >
            <Plus />添加模板
          </button>
        </div>
        <History
          v-if="page === 'history' || page === 'favorites'"
          :favorites="page === 'favorites'"
          :records="db.records"
          :embedded="false"
          @refresh="refresh"
        />
        <div v-if="page === 'settings'" class="card roomy stack">
          <h2>显示与使用</h2>
          <label
            >外观<select v-model="s.theme">
              <option value="light">浅色</option>
              <option value="dark">深色</option>
            </select></label
          >
          <div
            class="row"
            v-for="(v, k) in {
              ...(web ? {} : { boss: '在 BOSS 直聘显示', zl: '在智联招聘显示' }),
              saveHistory: '保存生成历史并复用相同请求',
            }"
          >
            {{ v }}<ElSwitch class="push" v-model="s[k]" />
          </div>
          <button class="primary push" @click="save">保存设置</button>
        </div>
        <div v-if="page === 'privacy'" class="card roomy stack">
          <h2>本地数据</h2>
          <p>
            生成、测试和整理时会向自选接口发送必要内容。自动过滤常见联系方式无法覆盖所有个人信息，请在发送前核对。
          </p>
          <a href="./PRIVACY.txt" target="_blank">查看隐私说明 <ExternalLink /></a>
          <div class="divider stack">
            <h2>迁移偏好</h2>
            <p>导出显示、网站、生成偏好与提示词，不含模型、密钥、简历及记录。</p>
            <div class="row">
              <button @click="exportConfig">导出 JSON</button
              ><label class="button"
                >导入 JSON<input hidden type="file" accept=".json" @change="restore"
              /></label>
            </div>
          </div>
          <div class="divider"><button class="warn" @click="wipe">清除全部本地数据</button></div>
        </div>
        <div v-if="page === 'about'" class="card roomy stack">
          <h2>写一句贴合岗位的开场白</h2>
          <p v-if="web">
            HelloOffer 网页版无需安装扩展。粘贴岗位介绍，生成后自行复制，网页和插件各自保存数据。
          </p>
          <p v-else>
            适用于 BOSS 直聘与智联招聘。打开职位详情，按 Alt + Shift +
            J，核对岗位并选择资料范围。插件只填入草稿，发送由你决定。
          </p>
          <p>
            网站布局可能变化。无法识别时可选中文字或粘贴到工作台。AI
            输出可能出错，匹配分仅反映已提取的证据。
          </p>
          <a target="_blank" href="./PRIVACY.txt">隐私说明</a
          ><a target="_blank" href="./LICENSES.txt">第三方许可</a
          ><a target="_blank" href="./PDF-LICENSE.txt">PDF.js 许可</a>
        </div>
      </section>
    </main>
    <div v-if="notice" class="toast">{{ notice }}</div>
  </div>
  <div v-else style="padding: 40px; font: 16px system-ui">{{ notice || '正在打开HelloOffer…' }}</div>
</template>
