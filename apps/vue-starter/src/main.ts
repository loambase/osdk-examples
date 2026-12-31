import { createApp } from 'vue';
import { createAutoTransport, createLoambasePlugin } from '@loambase/osdk-vue';
import App from './App.vue';
import { VUE_STARTER_FIXTURES } from './fixtures';
import './styles.css';

const transport = createAutoTransport({
  fixtures: VUE_STARTER_FIXTURES,
});

const app = createApp(App);
app.use(createLoambasePlugin({ transport }));
app.mount('#app');
