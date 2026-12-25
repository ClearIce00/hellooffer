import { asset } from './platform';
// 只加载扩展内的解析器和字库。禁用动态代码、字体加载和脚本执行。
let loader: Promise<any> | undefined;
export async function readPdf(file: File) {
  if (file.size > 15 * 1024 * 1024) throw Error('PDF 需小于 15 MB');
  if (!file.name.toLowerCase().endsWith('.pdf')) throw Error('请选择 PDF 文件');
  const lib = await (loader ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = asset('pdf.min.js');
    script.onload = () => resolve((window as any).pdfjsLib);
    script.onerror = () => reject(Error('无法加载 PDF 解析器'));
    document.head.append(script);
  }));
  lib.GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.js');
  const task = lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: asset('cmaps/'),
    cMapPacked: true,
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 40) throw Error('最多支持 40 页简历');
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item: any) => (item.str || '') + (item.hasEOL ? '\n' : '')).join(''));
    }
    const body = pages.join('\n').trim();
    if (body.length < 10) throw Error('未识别出文字，扫描件请先转为文本再粘贴');
    return body;
  } finally {
    await task.destroy();
  }
}
