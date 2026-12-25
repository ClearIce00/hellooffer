import type { Job } from './core';
export const platform = () => (location.hostname.endsWith('zhipin.com') ? 'boss' : 'zl');
const selectors = {
  boss: {
    title: [
      '.job-banner .name h1',
      '.job-detail-header .job-name',
      '.job-detail-header .job-title',
      '.job-detail-header .job-name-text',
      '.job-detail-box .job-title',
      '.job-detail-box .job-name',
      '.job-detail .job-name',
      '.job-info .job-name',
      '.job-primary .name h1',
      '.job-card-box.active .job-name',
      '.job-card-wrapper.active .job-name',
    ],
    detail: [
      '.job-sec-text',
      '.job-detail-section .job-sec-text',
      '.job-detail .job-description',
      '.job-detail .text',
      '.job-sec .text',
      '.job-detail-body .job-content',
    ],
    company: [
      '.sider-company .company-info a',
      '.sider-company .company-name',
      '.job-detail-header .company-name',
      '.company-info .name',
      '.job-card-wrapper.active .company-name',
      '.company-name',
    ],
    meta: ['.job-banner .info-primary p', '.job-detail-header .job-require', '.job-detail .job-tags'],
    resume: [
      '.resume-preview',
      '.resume-content',
      '.resume-box .resume-item',
      '.resume-item-box',
      '.resume-online',
      '.resume-edit-wrap',
      '.resume-item-list',
      '.online-resume',
      '.resume-container',
      '#resume',
    ],
    chat: [
      '#chat-input',
      '[contenteditable="true"].chat-input',
      '.chat-editor [contenteditable="true"]',
      '.chat-input textarea',
      '.chat-input-area [contenteditable="true"]',
      '.chat-input-area textarea',
      '.chat-input [contenteditable="true"]',
      '.chat-message textarea',
      '.chat-conversation textarea',
    ],
  },
  zl: {
    title: [
      '.summary-plane__title-name',
      '.summary-plane__title',
      '.summary-plane__title h1',
      '.job-detail__title',
      '.job-summary .job-name',
      '.job-detail .job-name',
      '.job-name',
      '.job-title',
      '.position-name',
    ],
    detail: [
      '.describtion__detail-content',
      '.describtion__detail',
      '.description__detail-content',
      '.job-description',
      '.job-detail-content',
      '.job-detail .content',
      '.job-responsibility',
      '.job-desc',
    ],
    company: [
      '.company__title',
      '.company__title-name',
      '.company-info__name',
      '.company-name',
      '.company-title',
    ],
    meta: ['.summary-plane__info', '.summary-plane__info-list', '.job-summary .job-info'],
    resume: [
      '.resume-preview',
      '.resume-content',
      '.resume-detail',
      '.resume-container',
      '.resume__content',
      '.resume-main',
      '#resume',
    ],
    chat: [
      '.chat-input textarea',
      '.chat-input-area [contenteditable="true"]',
      '.chat-input-area textarea',
      '.chat-input [contenteditable="true"]',
      '.im-chat-input textarea',
      '.im-editor [contenteditable="true"]',
      '.chat-editor textarea',
      '#chat-input',
      '.chat-textarea',
      '.chat-box [contenteditable="true"]',
    ],
  },
};
function visible(el: HTMLElement) {
  const style = getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
}
function read(list: string[], root: ParentNode = document, all = false) {
  for (const s of list) {
    const els = Array.from(root.querySelectorAll<HTMLElement>(s)).filter(visible);
    const text = (all ? els : els.slice(0, 1))
      .map((e) => (e.innerText || e.textContent || '').trim())
      .join('\n');
    if (text) return text;
  }
  return '';
}
// 按文档顺序合并当前岗位的多个区块，跳过推荐职位、聊天及重复的子节点。
function description(s: typeof selectors.boss) {
  const excluded =
    '.job-recommend,.recommend-job,.related-jobs,.recommend-list,.job-card-wrapper,.job-list-box,.chat-box,.resume-preview,.company-intro,aside,nav,footer';
  const heading =
    /^(职位描述|岗位职责|职位职责|岗位描述|岗位介绍|职位详情|职位介绍|工作内容|任职资格|任职要求|岗位要求|职位要求|工作职责|招聘要求|加分项|技能要求|职位福利|薪资福利|工作地点|工作地址)[：:]?$/;
  const detail = [
    ...s.detail,
    '.job-requirements',
    '.job-requirement',
    '.job-responsibility',
    '.job-skills',
    '.job-benefits',
    '.job-tags',
    '.job-label-list',
    '.job-detail-section',
    '.job-sec .job-tags',
    '.job-address',
    '.job-location',
    '.job-banner .salary',
    '.summary-plane__salary',
    '.describtion__skills',
    '.describtion__detail-list',
    '.job-description-content',
  ].join(',');
  const headings = 'h2,h3,h4,h5,strong,.title,.job-sec-title,.section-title';
  const text = (el: HTMLElement) => (el.innerText || el.textContent || '').trim();
  const allowed = (el: HTMLElement) => !el.closest(excluded) && visible(el);
  const body = Array.from(document.querySelectorAll<HTMLElement>(detail)).filter(allowed);
  const heads = Array.from(document.querySelectorAll<HTMLElement>(headings)).filter(
    (el) => heading.test(text(el)) && allowed(el),
  );
  const anchor = body.find((el) => el.matches(s.detail.join(','))) || heads[0] || body[0];
  const scope =
    anchor?.closest(
      '.job-detail-box,.job-detail-container,.job-detail-wrapper,.job-detail,.job-detail-body,.job-detail__main,.job-detail-content-wrap,main',
    ) || document;
  const parts = new Set<HTMLElement>();
  for (const el of body)
    if (scope.contains(el) || el.matches('.job-banner .salary,.summary-plane__salary')) parts.add(el);
  for (const head of heads) {
    if (!scope.contains(head)) continue;
    parts.add(head);
    for (
      let el = head.nextElementSibling as HTMLElement | null;
      el;
      el = el.nextElementSibling as HTMLElement | null
    ) {
      if (
        el.matches(
          'h2,h3,h4,h5,.section-title,.job-sec-title,.title,.job-sec,.job-recommend,.company-info,.boss-info,.job-boss-info',
        ) ||
        el.querySelector('h2,h3,h4') ||
        /^(公司介绍|其他职位|推荐职位|工商信息|招聘者信息|公司简介|猜你喜欢)/.test(text(el))
      )
        break;
      if (allowed(el) && !el.matches('button,script,style')) parts.add(el);
    }
  }
  const ordered = [...parts]
    .filter((el) => ![...parts].some((parent) => parent !== el && parent.contains(el)))
    .sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
  const chunks = ordered.map((el) => {
    if (!el.querySelector(excluded)) return text(el);
    return Array.from(el.childNodes)
      .map(function extract(n: Node): string {
        if (n.nodeType === 3) return n.textContent || '';
        if (!(n instanceof HTMLElement) || !allowed(n)) return '';
        return n.querySelector(excluded) ? Array.from(n.childNodes).map(extract).join('\n') : text(n);
      })
      .join('\n');
  });
  if (chunks.length)
    chunks.unshift(
      ...Array.from(document.querySelectorAll<HTMLElement>(s.meta.join(',')))
        .filter(allowed)
        .map(text),
    );
  return [...new Set(chunks.map((t) => t.trim()).filter(Boolean))].join('\n');
}
export function identify(): Job {
  const s = selectors[platform()];
  let title = read(s.title),
    company = read(s.company),
    detail = description(s);
  if (!title && detail) title = read(['h1']);
  if (!detail && !title) company = '';
  const key = [
    location.origin + location.pathname,
    new URLSearchParams(location.search).get('jobId') || '',
    title,
    company,
    detail,
  ].join('|');
  return {
    title: title.slice(0, 150),
    company: company.slice(0, 120),
    detail,
    key,
  };
}
export function online() {
  const body = read(selectors[platform()].resume, document, true);
  if (body.length < 30 || !/(经历|技能|教育|求职|优势|工作经验)/.test(body))
    throw Error('请在本人在线简历页展开内容，或选中文字后点击「导入选区」');
  return body;
}
export function fill(text: string, expected: string) {
  if (expected !== identify().key) throw Error('当前页面或职位已变化，请核对后重新生成');
  if (!text.trim()) throw Error('内容为空');
  const nodes = [
    ...new Set(
      selectors[platform()].chat.flatMap((s) => Array.from(document.querySelectorAll<HTMLElement>(s))),
    ),
  ];
  const targets = nodes.filter(
    (e) =>
      visible(e) &&
      (e.isContentEditable ||
        e.matches(
          'textarea:not(:disabled):not([readonly]),input[type=text]:not(:disabled):not([readonly])',
        )),
  );
  if (targets.length !== 1) throw Error('请打开唯一的聊天输入框，或复制后手动粘贴');
  const el = targets[0],
    existing = el.isContentEditable ? el.innerText : (el as HTMLInputElement).value;
  if (existing.trim() && !confirm('输入框已有草稿，确认覆盖吗？')) return false;
  el.focus();
  if (el.isContentEditable) el.textContent = text;
  else {
    const proto =
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, text);
  }
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
