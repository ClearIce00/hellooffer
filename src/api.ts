import { endpoint, newModel } from './core';
export async function request(
  m: typeof newModel,
  messages: any[],
  controller: AbortController,
  list = false,
  progress = (n: number) => {},
) {
  const { base } = endpoint(m.base);
  if (!list && !m.model.trim()) throw Error('请填写模型名称');
  const timer = setTimeout(() => controller.abort('timeout'), m.timeout * 1000);
  try {
    const response = await fetch(base + (list ? '/models' : '/chat/completions'), {
      method: list ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(m.key ? { Authorization: 'Bearer ' + m.key } : {}),
      },
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
      body: list
        ? undefined
        : JSON.stringify({
            model: m.model,
            messages,
            stream: m.stream,
            temperature: m.temperature,
            max_tokens: m.max,
          }),
    });
    if (!response.ok) throw Error('接口返回 HTTP ' + response.status + '，请检查地址、权限、密钥及模型');
    if (list)
      return (await response.json()).data.map((m: any) => m.id).filter((s: any) => typeof s === 'string');
    if (!response.headers.get('content-type')?.includes('text/event-stream')) {
      const o = await response.json();
      return { text: o.choices?.[0]?.message?.content || '', tokens: o.usage?.total_tokens || 0 };
    }
    // 一次读取可能只有半行 SSE。保留不完整的行，直到下次读到换行符。
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let pending = '',
      text = '',
      tokens = 0,
      done = false,
      reported = 0;
    while (!done) {
      const part = await reader.read();
      pending += (part.value || '') + (part.done ? '\n' : '');
      const lines = pending.split(/\r?\n/);
      pending = lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const s = line.slice(5).trim();
        if (s === '[DONE]') {
          done = true;
          break;
        }
        if (!s) continue;
        const obj = JSON.parse(s);
        if (obj.error) throw Error('模型流式输出异常');
        text += obj.choices?.[0]?.delta?.content || '';
        tokens = obj.usage?.total_tokens || tokens;
        if (text.length > reported + 16) {
          reported = text.length;
          progress(reported);
        }
      }
      if (part.done) break;
    }
    await reader.cancel().catch(() => {});
    return { text, tokens };
  } catch (e) {
    if (controller.signal.aborted)
      throw Error(
        controller.signal.reason === 'timeout' ? '请求超时，请检查接口或增加超时时间' : '已停止生成',
      );
    if (e instanceof TypeError)
      throw Error(
        import.meta.env.MODE === 'web'
          ? '无法连接，请检查接口地址、网络，以及服务端是否允许当前网页的跨域请求（CORS）'
          : '连接失败，请确认服务地址、网络及扩展访问权限',
      );
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
