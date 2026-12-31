import React from 'react';
import { createRoot } from 'react-dom/client';
import { LoambaseProvider } from '@loambase/osdk-react';
import { App } from './App';
import { INFRA_WARROOM_FIXTURES } from './fixtures';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LoambaseProvider fixtures={INFRA_WARROOM_FIXTURES}>
      <App />
    </LoambaseProvider>
  </React.StrictMode>,
);
