import { web, events } from './platform';
import { ref } from 'vue';
export const notice = ref('');
let timer: number;
export function toast(s: string) {
  clearTimeout(timer);
  notice.value = s;
  timer = window.setTimeout(() => (notice.value = ''), 4400);
}
export async function call(op: string, fields: any = {}) {
  const message = JSON.parse(JSON.stringify({ op, ...fields }));
  if (web) {
    const { handle } = await import('./service');
    return handle(message, {}, (progress) =>
      events.forEach((send) => send({ requestId: fields.requestId, progress })),
    );
  }
  const result = await chrome.runtime.sendMessage(message);
  if (result?.error) throw Error(result.error);
  return result?.value;
}
export const clone = (x: any) => JSON.parse(JSON.stringify(x));
export const formatTime = (n: number) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export async function copy(s: string) {
  try {
    await navigator.clipboard.writeText(s);
    toast('已复制到剪贴板');
  } catch {
    toast('复制受限，请选中文字手动复制');
  }
}
export function fail(e: any) {
  toast(e.message || String(e));
}
