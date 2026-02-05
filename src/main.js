import { createApp } from 'vue'
import App from './App.vue'
import { h, Text } from './runtime/vnode'
import { render } from './runtime/render'

createApp(App).mount('#app')
const container = document.createElement('div');
document.body.appendChild(container);

