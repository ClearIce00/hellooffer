export const web = import.meta.env.MODE === 'web';
export const events = new Set<(message: any) => void>();
export const asset = (name: string) =>
  web ? new URL(name, document.baseURI).href : chrome.runtime.getURL(name);
export function browserArea(type: 'localStorage' | 'sessionStorage') {
  const key = 'hellooffer.v1';
  const load = () => JSON.parse(window[type].getItem(key) || '{}');
  return {
    async get(keys: string | string[] | null) {
      const all = load();
      return keys === null ? all : Object.fromEntries([keys].flat().map((k) => [k, all[k]]));
    },
    async set(values: Record<string, unknown>) {
      try {
        window[type].setItem(key, JSON.stringify({ ...load(), ...values }));
      } catch {
        throw Error('无法保存，请检查浏览器存储权限或清理历史记录');
      }
    },
    async remove(k: string) {
      const all = load();
      delete all[k];
      window[type].setItem(key, JSON.stringify(all));
    },
    async clear() {
      window[type].removeItem(key);
    },
  };
}
