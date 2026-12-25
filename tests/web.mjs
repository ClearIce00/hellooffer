import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
const html = readFileSync('dist/web/index.html', 'utf8');
const url = 'http://127.0.0.1:4173/';
const w = new JSDOM(html, { url, runScripts: 'outside-only' }).window;
const d = w.document;
const src = d.querySelector('script').getAttribute('src');
const wait = () => new Promise((r) => setTimeout(r, 55));
w.scrollTo = () => {};
Object.defineProperty(w, 'crypto', { value: webcrypto });
w.TextEncoder = TextEncoder;
let calls = 0;
w.fetch = async (path, init) => {
  assert.equal(path, 'https://example.invalid/v1/chat/completions');
  assert.equal(init.headers.Authorization, 'Bearer test-key');
  assert(JSON.parse(init.body).messages[1].content.includes('岗位末行'));
  calls++;
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            greetings: ['我希望参与前端组件的开发。'],
            summary: '组件开发',
            advice: '结合项目举例',
          }),
        },
      },
    ],
  });
};
const button = (label, root = d) => {
  const b = [...root.querySelectorAll('button')].find((e) => e.textContent.trim() === label);
  assert(b, label + ': ' + d.body.textContent.slice(-220));
  b.click();
};
function input(el, v) {
  el.value = v;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
}
assert(!w.chrome);
w.eval(
  readFileSync('dist/web/' + src, 'utf8').replaceAll(
    'import.meta.url',
    JSON.stringify(new URL(src, url).href),
  ),
);
await wait();
assert(d.querySelector('nav')?.textContent.includes('HelloOffer'), d.body.textContent);
const desc = d.querySelector('.desk textarea');
input(desc, '前端开发\n岗位末行');
button('配置 AI 接口');
await wait();
const fields = d.querySelectorAll('form input');
input(fields[1], 'https://example.invalid/v1');
input(fields[2], 'test-key');
input(fields[3], 'example');
button('保存并启用');
await wait();
assert(!JSON.stringify(w.localStorage).includes('test-key'));
assert(JSON.stringify(w.sessionStorage).includes('test-key'), d.body.textContent);
button('工作台', d.querySelector('nav'));
await wait();
assert.equal(d.querySelector('.desk textarea').value, desc.value);
button('生成打招呼语');
await wait();
assert(d.querySelector('.quote')?.textContent.includes('我希望参与前端组件的开发'), d.body.textContent);
assert.equal(calls, 1);
assert(JSON.parse(w.localStorage.getItem('hellooffer.v1')).records.length === 1);
assert(!d.querySelector('.desk').textContent.includes('填入'));
button('通用设置', d.querySelector('nav'));
await wait();
assert(!d.querySelector('.narrow').textContent.includes('BOSS'));
w.close();
console.log(
  'PASS standalone web: no extension APIs, model setup, session key, job draft, generation and history',
);
