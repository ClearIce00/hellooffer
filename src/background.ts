import { handle } from './service';
const open = (name = 'work') => chrome.tabs.create({ url: chrome.runtime.getURL('index.html#' + name) });
chrome.action.onClicked.addListener(() => open());
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (tab?.id)
    try {
      await chrome.tabs.sendMessage(tab.id, 'toggle');
    } catch {
      open();
    }
});
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') open();
});
chrome.runtime.onMessage.addListener((q, sender, respond) => {
  handle(q, sender, (n) => {
    const msg = { progress: n, requestId: q.requestId };
    if (sender.url?.startsWith(chrome.runtime.getURL('')))
      chrome.runtime.sendMessage(msg).catch(() => {});
    else if (sender.tab?.id) chrome.tabs.sendMessage(sender.tab.id, msg).catch(() => {});
  }).then(
    (value) => respond({ value }),
    (e) => respond({ error: e.message }),
  );
  return true;
});
