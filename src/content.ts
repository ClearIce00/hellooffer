import { createApp } from 'vue';
import Drawer from './Drawer.vue';
import css from './style.css?inline';
import { fail } from './bridge';
const host = document.createElement('div');
host.style.cssText =
  'all:initial!important;position:fixed!important;z-index:2147483646!important;top:0!important;left:0!important;width:0!important;height:0!important';
const shadow = host.attachShadow({ mode: 'closed' });
const style = document.createElement('style');
style.textContent = css;
const app = document.createElement('div');
shadow.append(style, app);
document.documentElement.appendChild(host);
const vue = createApp(Drawer);
vue.config.errorHandler = fail;
vue.mount(app);
