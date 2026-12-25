import { defaults, payload, instructions, parseOutput, endpoint, clean } from './core';
import { request } from './api';
import { web, browserArea } from './platform';
const local = web ? browserArea('localStorage') : chrome.storage.local,
  session = web ? browserArea('sessionStorage') : chrome.storage.session;
const secured = web
  ? Promise.resolve()
  : chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const jobs = new Map<string, AbortController>();
let queue = Promise.resolve();
function exclusive(fn: () => Promise<any>) {
  const work = queue.then(fn);
  queue = work.catch(() => {});
  return work;
}
const uid = () => crypto.randomUUID();
async function saveRecord(record: any, tokens: number) {
  await exclusive(async () => {
    const {
      records = [],
      stats = { calls: 0, tokens: 0 },
      settings,
    } = await local.get(['records', 'stats', 'settings']);
    const updates: any = { stats: { calls: stats.calls + 1, tokens: stats.tokens + tokens } };
    if (record && settings?.saveHistory !== false) {
      const all = [record, ...records];
      updates.records = all.filter((r: any, i: number) => r.star || i < 100);
    }
    await local.set(updates);
  });
}
async function hash(data: any) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data)));
  return Array.from(new Uint8Array(bytes)).join('-');
}
export async function handle(
  q: any,
  sender: chrome.runtime.MessageSender,
  progress: (n: number) => void,
) {
  await secured;
  const admin = web || sender.url?.split('#')[0] === chrome.runtime.getURL('index.html');
  const tab = String(sender.tab?.id);
  if (!admin && !/^https:\/\/(?:[\w-]+\.)*(?:zhipin\.com|zhaopin\.(?:com|cn))\//.test(sender.url || ''))
    throw Error('来源不支持');
  if (q.op === 'abort') {
    jobs.get(tab)?.abort();
    return;
  }
  if (q.op === 'open') {
    if (!web) await chrome.tabs.create({ url: chrome.runtime.getURL('index.html#' + q.page) });
    return;
  }
  if (q.op === 'import') {
    if (!q.body?.trim()) throw Error('请打开在线简历页或选中个人简历文字');
    await session.set({ draft: q.body.slice(0, 40000) });
    if (!web) await chrome.tabs.create({ url: chrome.runtime.getURL('index.html#resumes') });
    return;
  }
  const db = await local.get(null);
  const settings = { ...defaults, ...db.settings, prefs: { ...defaults.prefs, ...db.settings?.prefs } };
  if (!db.settings?.greetingVersion && settings.prefs.limit === 80)
    settings.prefs.limit = defaults.prefs.limit;
  settings.prefs.limit = Math.max(80, settings.prefs.limit);
  const { models = [], resumes = [], records = [] } = db;
  const selected = models.find((m: any) => m.id === db.active);
  const keys = (await session.get('keys')).keys || {};
  const hydrate = (m: any) => ({ ...m, key: m.persist ? m.key : keys[m.id] || '' });
  const ready = !!selected && (!selected.needsKey || hydrate(selected).key !== '');
  if (q.op === 'read') {
    // 仅受信任的扩展页面可以取得完整简历及密钥。
    const common = {
      revision: db.revision,
      position: db.position,
      ready: ready || import.meta.env.MODE === 'demo',
      settings: admin ? settings : { ...settings, profile: !!settings.profile },
      modelName: selected?.name || '',
      records,
      resumes: admin ? resumes : resumes.map(({ name, id }: any) => ({ name, id })),
      stats: db.stats,
    };
    if (!admin) return common;
    const { draft } = await session.get('draft');
    if (draft) await session.remove('draft');
    return { ...common, models: models.map(hydrate), active: db.active, draft };
  }
  if (q.op === 'position') return local.set({ position: q.position });
  if (q.op === 'mode') {
    await exclusive(async () => {
      const { settings: old } = await local.get('settings');
      await local.set({ settings: { ...old, mode: q.mode, resumeId: q.resumeId } });
    });
    return;
  }
  if (q.op === 'record')
    return exclusive(async () => {
      let { records = [] } = await local.get('records');
      const entry = records.find((r: any) => r.id === q.id);
      if (q.action === 'clear') records = records.filter((r: any) => r.star);
      if (q.action === 'delete') records = records.filter((r: any) => r.id !== q.id);
      if (entry && q.action === 'star') entry.star = !entry.star;
      if (entry && q.action === 'edit') {
        entry.greetings = q.greetings;
        entry.cache = '';
      }
      await local.set({ records });
    });
  if (q.op === 'generate' || (admin && q.op === 'organize')) {
    if (!ready && import.meta.env.MODE !== 'demo')
      throw Error('请先在 AI 模型中配置接口，临时密钥在会话结束后需重新填写');
    const m = selected ? hydrate(selected) : { name: '演示' };
    if (
      import.meta.env.MODE !== 'demo' &&
      !web &&
      !(await chrome.permissions.contains({ origins: [endpoint(m.base).origin] }))
    )
      throw Error('请在模型设置重新授权接口地址');
    const organize = q.op === 'organize';
    const data = organize
      ? { 原文: clean(q.body) }
      : payload(q, settings, q.mode === 'resume' ? resumes : []);
    const sys = instructions(q.kind, q.mode, q.prefs?.combine);
    // 缓存包含当前模式和本次实际参与生成的数据，不在记录里复制整份简历。
    const cache = await hash([
      m.id,
      m.base,
      m.model,
      m.temperature,
      sys,
      data,
      q.job?.key,
      q.mode,
      q.resumeId && q.mode === 'resume' ? q.resumeId : '',
    ]);
    if (!organize && !q.force && settings.saveHistory) {
      const old = records.find((r: any) => r.cache === cache);
      if (old) return { ...old, cached: true };
    }
    const ctrl = new AbortController();
    jobs.get(tab)?.abort();
    jobs.set(tab, ctrl);
    try {
      let result: any;
      if (import.meta.env.MODE === 'demo') {
        await new Promise((r) => setTimeout(r, 600));
        result = {
          text: JSON.stringify({
            greetings: [
              '我对岗位中提到的项目协作很感兴趣，希望参与需求梳理和项目交付。',
              '我很希望能参与团队的日常业务开发，跟进项目从需求到落地的过程。',
              '我对这份工作涉及的业务方向很感兴趣，希望有机会加入团队。',
            ].slice(0, q.prefs?.count),
            summary: '演示数据 · 关注岗位要求与实际职责',
            advice: '优先介绍与核心职责相关的项目。',
            dimensions:
              q.mode === 'resume'
                ? [
                    {
                      name: '岗位职责',
                      requirement: (q.job.detail || q.job.title).slice(0, 12),
                      status: '部分符合',
                      evidence: data.个人简历?.slice(0, 12),
                    },
                  ]
                : undefined,
            body: q.body,
          }),
          tokens: 0,
        };
      } else
        result = await request(
          m,
          [
            { role: 'system', content: sys },
            { role: 'user', content: JSON.stringify(data) },
          ],
          ctrl,
          false,
          progress,
        );
      if (ctrl.signal.aborted) throw Error('已停止生成');
      const out = parseOutput(result.text, q, data);
      if (organize) {
        await saveRecord(null, result.tokens);
        return out;
      }
      const record = {
        ...out,
        id: uid(),
        time: Date.now(),
        cache,
        mode: q.mode,
        job: q.job,
        model: m.name,
      };
      await saveRecord(record, result.tokens);
      return record;
    } finally {
      if (jobs.get(tab) === ctrl) jobs.delete(tab);
    }
  }
  if (!admin) throw Error('请在设置页操作');
  if (q.op === 'save')
    await local.set({ settings: q.settings, resumes: q.resumes, revision: Date.now() });
  if (q.op === 'wipe') {
    jobs.forEach((c) => c.abort());
    await local.clear();
    await session.clear();
    if (web) return;
    const perms = await chrome.permissions.getAll();
    const origins = (perms.origins || []).filter(
      (o) => !o.includes('*.zhipin.com') && !o.includes('*.zhaopin.'),
    );
    if (origins.length) await chrome.permissions.remove({ origins });
  }
  if (q.op === 'test' || q.op === 'list') {
    const result = await request(
      q.model,
      [{ role: 'user', content: '只回复 OK' }],
      new AbortController(),
      q.op === 'list',
    );
    if (q.op === 'list') return result;
    if (!result.text) throw Error('接口未返回消息，请检查模型');
    return '连接成功';
  }
  if (q.op === 'models') {
    const stored: any = {},
      safe = q.models.map((m: any) => {
        if (!m.persist) stored[m.id] = m.key;
        return { ...m, key: m.persist ? m.key : '', needsKey: !!(m.key || m.needsKey) };
      });
    await session.set({ keys: stored });
    await local.set({ models: safe, active: q.active });
  }
}
