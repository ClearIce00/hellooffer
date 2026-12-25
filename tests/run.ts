import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { readFileSync as read, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  opening,
  closing,
  payload,
  defaults,
  pref,
  endpoint,
  score,
  parseOutput,
  clean,
  newModel,
} from '../src/core';
import { fill, identify, online } from '../src/sites';
import { request } from '../src/api';
const delay = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const resumes = [{ name: '测试', id: 'r', body: '使用 Vue 开发，原文保密 13812345678' }];
const job = { title: '开发', company: '单位', detail: '要求 Vue 经验', key: 'k' };
const settings = { ...defaults, profile: '简要经历' };
const q = { prefs: pref, job, mode: 'job', resumeId: 'r', kind: 'greet' };
assert.equal(pref.limit, 180);
const sample = opening + '我在项目里负责 Vue 开发。' + closing;
assert.deepEqual(
  parseOutput(JSON.stringify({ greetings: [sample, '我在项目里负责 Vue 开发。'] }), q, {}).greetings,
  [sample],
);
const j = payload(q, settings, resumes);
assert(!JSON.stringify(j).includes('原文保密'));
assert(!JSON.stringify(j).includes('简要经历'));
assert.equal(payload({ ...q, mode: 'profile' }, settings, resumes).简要信息, '简要经历');
const data = payload({ ...q, mode: 'resume' }, settings, resumes);
assert(!JSON.stringify(data).includes('138123'));
assert(!JSON.stringify(data).includes('简要经历'));
assert.throws(() => payload({ ...q, mode: 'resume' }, settings, []));
assert.throws(() => endpoint('http://example.com/v1'));
assert.throws(() => endpoint('https://example.com/?secret=token'));
assert.equal(endpoint('http://localhost:8000/v1/chat/completions').base, 'http://localhost:8000/v1');
const dimensions = [
  { name: '核心技能', requirement: 'Vue', evidence: '使用 Vue', status: '符合' },
  { name: '项目经验', requirement: '经验', evidence: '编造', status: '符合' },
];
assert.equal(score(dimensions, data).percent, 58);
assert.equal(score([], data).percent, null);
assert.equal(parseOutput('{"greetings":["我对岗位有兴趣"],"dimensions":[]}', q, j).match, null);
assert.throws(() => parseOutput('broken', q, j));
assert(!clean('test@example.net').includes('@'));
console.log('PASS privacy, input validation, output parsing, evidence checks');
const original = globalThis.fetch;
const m = {
  ...newModel,
  name: 'test',
  model: 'test',
  base: 'https://example.invalid/v1',
  id: 'model',
  key: 'fake-token',
};
globalThis.fetch = async () =>
  new Response(
    'data: {"choices":[{"delta":{"content":"第一"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"句"}}],"usage":{"total_tokens":10}}\n\ndata: [DONE]\n',
    { headers: { 'content-type': 'text/event-stream' } },
  );
assert.deepEqual(await request(m, [], new AbortController()), { text: '第一句', tokens: 10 });
let calls: any[] = [];
globalThis.fetch = async (url, init) => {
  calls.push(JSON.parse(init!.body as string));
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            greetings: ['您好，我希望应聘开发岗位，敬请查阅我的简历。'],
            summary: '岗位重点',
            advice: '建议',
            dimensions,
          }),
        },
      },
    ],
  });
};
function area(initial: any = {}) {
  const db = structuredClone(initial);
  return {
    get: async (k) =>
      structuredClone(k === null ? db : Object.fromEntries([k].flat().map((n) => [n, db[n]]))),
    set: async (o) => Object.assign(db, structuredClone(o)),
    remove: async (k) => delete db[k],
    clear: async () => Object.keys(db).forEach((k) => delete db[k]),
    setAccessLevel: async () => {},
  };
}
const local = area({ resumes, settings });
let listener: any;
const noop = { addListener() {} };
const api: any = {
  storage: { local, session: area() },
  permissions: { contains: async () => true, request: async () => true },
  action: { onClicked: noop },
  commands: { onCommand: noop },
  runtime: {
    onInstalled: noop,
    getURL: (s: string) => 'chrome-extension://test/' + s,
    onMessage: {
      addListener(fn) {
        listener = fn;
      },
    },
  },
};
globalThis.chrome = api;
const dir = 'dist/chrome/';
const manifest = JSON.parse(read(dir + 'manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
const bg = read(dir + 'background.js', 'utf8');
assert(!bg.includes('演示数据'));
await import('../dist/chrome/background.js');
const admin = api.runtime.getURL('index.html');
const page = 'https://www.zhipin.com/job_detail/1.html';
function send(q: any, url = admin) {
  return new Promise<any>((resolve) => listener(q, { url, tab: { id: 1 } }, resolve));
}
assert.equal((await send({ op: 'read' })).value.ready, false);
assert((await send({ op: 'generate', ...q })).error);
assert((await send({ op: 'models', models: [m], active: m.id }, page)).error);
await send({ op: 'models', models: [m], active: m.id });
assert(!JSON.stringify(await local.get(null)).includes(m.key));
const snapshot = await send({ op: 'read' }, page);
assert(!JSON.stringify(snapshot).includes(m.key));
assert(!JSON.stringify(snapshot).includes('原文保密'));
for (const mode of ['job', 'job', 'profile', 'resume']) {
  const r = await send({ op: 'generate', ...q, mode }, page);
  assert(!r.error, r.error);
  assert.equal(r.value.mode, mode);
}
assert.equal(calls.length, 3);
assert.equal((await send({ op: 'read' }, page)).value.records.length, 3);
const rec = (await send({ op: 'read' })).value.records[0];
await send({ op: 'record', action: 'star', id: rec.id }, page);
assert((await send({ op: 'read' })).value.records[0].star);
await send({ op: 'record', action: 'clear' }, page);
assert.equal((await send({ op: 'read' })).value.records.length, 1);
assert(!JSON.stringify(calls[0]).includes('原文保密'));
assert(!JSON.stringify(calls[0]).includes('简要经历'));
assert(JSON.stringify(calls[2]).includes('原文保密'));
console.log(
  'PASS stream decoding, production background, empty configuration, session key isolation, mode-specific cache',
);
const example =
  '<div class="job-banner"><div class="name"><h1>开发</h1></div></div><div class="job-sec-text">要求 Vue 经验</div><textarea id="chat-input"></textarea><div class="resume-preview">工作经历 这是测试简历 个人技能 教育经历 测试测试测试测试测试测试测试测试测试</div>';
function browser(url, html) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  win.HTMLElement.prototype.getClientRects = () => [{}];
  win.chrome = {
    ...api,
    runtime: {
      ...api.runtime,
      sendMessage: (q: any) => send(q, url),
      onMessage: { ...noop, removeListener() {} },
    },
  };
  win.scrollTo = () => {};
  win.confirm = () => true;
  return win;
}
for (const boss of [true, false]) {
  const win = browser(
    boss ? page : 'https://jobs.zhaopin.com/123.htm',
    boss
      ? example
      : '<div class="summary-plane__title">前端</div><div class="describtion__detail-content">技术要求</div><div class="chat-input"><textarea></textarea></div>',
  );
  for (const n of [
    'document',
    'location',
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'InputEvent',
    'Event',
    'getComputedStyle',
    'confirm',
  ])
    globalThis[n] = win[n];
  const current = identify();
  assert.equal(current.title, boss ? '开发' : '前端');
  assert(current.detail);
  if (boss) assert(online().includes('个人技能'));
  const box = win.document.querySelector('textarea')!;
  let inputs = 0;
  box.oninput = () => inputs++;
  assert(fill('招呼语', current.key));
  assert.equal(box.value, '招呼语');
  assert.equal(inputs, 1);
  globalThis.confirm = () => false;
  assert(!fill('不可覆盖', current.key));
  assert.throws(() => fill('过期', 'old'));
  win.close();
}
console.log(
  'PASS BOSS and Zhaopin DOM fixtures, resume extraction, draft preservation, stale job protection',
);
const click = (root: any, label: string) => {
  const btn = [...root.querySelectorAll('button')].find(
    (e: any) => e.textContent.trim().replace(/\d+$/, '').trim() === label,
  );
  assert(btn, 'missing button ' + label + ' in ' + root.textContent.slice(-650));
  btn.click();
};
const win = browser(admin, '<div id="app"></div>');
const asset = readdirSync(dir + 'assets').find((v) => v.endsWith('.js'));
win.eval(read(dir + 'assets/' + asset, 'utf8'));
await delay();
assert(win.document.body.textContent.includes('工作台'), win.document.body.textContent);
for (const label of [
  '简历管理',
  'AI 模型',
  '生成偏好',
  '提示词模板',
  '历史记录',
  '我的收藏',
  '通用设置',
  '隐私与数据',
  '关于 HelloOffer',
  '工作台',
]) {
  click(win.document.querySelector('nav'), label);
  await delay();
  assert.equal(win.document.querySelector('h1')?.textContent, label);
}
win.close();
assert.throws(() => parseOutput(JSON.stringify({ greetings: ['方便聊聊吗？', '请问还在招聘吗'] }), q, j));
assert.deepEqual(
  parseOutput(JSON.stringify({ greetings: ['请问还招人吗？', '我参与过相关项目。'] }), q, j).greetings,
  [opening + '我参与过相关项目。' + closing],
);
const w = browser(
  page,
  example +
    '<h3>任职要求</h3><p>熟悉组件库</p><p>' +
    '项目'.repeat(6200) +
    '</p><div class="job-sec-text">末段加分条件</div><div class="job-recommend"><div class="job-sec-text">无关推荐</div></div>',
);
let root: any;
const attach = w.Element.prototype.attachShadow;
w.Element.prototype.attachShadow = function (arg) {
  return (root = attach.call(this, arg));
};
w.eval(read(dir + 'content.js', 'utf8'));
await delay();
root.querySelector('.orb').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' }));
await delay();
assert(root.querySelector('.drawer').textContent.includes('仅岗位'));
click(root, '生成打招呼语');
await delay(60);
click(root, '填入');
await delay();
assert.equal(w.document.querySelector('textarea').value, opening + '我希望应聘开发岗位。' + closing);
click(root, '关联简历');
await delay();
assert(!root.querySelector('.quote'));
click(root, '岗位分析');
await delay();
assert(!root.querySelector('.tabs').textContent.includes('岗位分析'));
await delay(60);
assert(root.querySelector('.drawer').textContent.includes('58%'));
const sent = JSON.parse(calls.at(-1).messages[1].content).招聘描述;
assert(
  sent.includes('熟悉组件库') &&
    sent.includes('末段加分条件') &&
    !sent.includes('无关推荐') &&
    sent.length > 12000,
);
console.log('PASS full job text through analysis request, unrelated content excluded, questions removed');
w.close();
console.log(
  'PASS built Vue dashboard, all navigation entries, Shadow DOM assistant, generate, fill, switch modes, analyze',
);
globalThis.fetch = original;
const require = createRequire(import.meta.url);
const pdf = require('./pdf.cjs');
pdf.GlobalWorkerOptions.workerSrc = './pdf.worker.cjs';
const stream = 'BT /F1 14 Tf 10 180 Td (Test resume Vue) Tj ET';
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
];
let bytes = '%PDF-1.4\n',
  xref = 'xref\n0 6\n0000000000 65535 f \n';
objects.forEach((s, i) => {
  xref += String(bytes.length).padStart(10, '0') + ' 00000 n \n';
  bytes += i + 1 + ' 0 obj\n' + s + '\nendobj\n';
});
bytes += xref + 'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' + bytes.length + '\n%%EOF';
const task = pdf.getDocument({
  data: new TextEncoder().encode(bytes),
  disableFontFace: true,
  isEvalSupported: false,
  standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/',
});
const doc = await task.promise;
const lines = await (await doc.getPage(1)).getTextContent();
assert.equal(lines.items[0].str, 'Test resume Vue');
await task.destroy();
console.log('PASS bundled PDF parser reads a text PDF');
