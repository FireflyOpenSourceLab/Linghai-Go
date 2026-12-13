import { createApp } from 'vue'

// Material Design 3（md3.io 的 material 包）
// styles/typography 会一并带入完整的基础样式（主题、色彩 / 形状 / 字体 token、reset）
// 加上完整的字号刻度（--mtrl-sys-typescale-*）与 .mtrl-* 排版工具类。
// 组件自身把样式放在 shadow root 里，所以页面级只需要这一个样式表。
import 'material/styles/typography'

import './styles/main.css'
import App from './App.vue'

createApp(App).mount('#app')
