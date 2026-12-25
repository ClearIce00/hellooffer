import { createApp } from 'vue';
import App from './App.vue';
import { fail } from './bridge';
import 'element-plus/theme-chalk/base.css';
import 'element-plus/theme-chalk/el-switch.css';
import './style.css';
const app = createApp(App);
app.config.errorHandler = fail;
app.mount('#app');
