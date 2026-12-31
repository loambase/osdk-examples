import React from 'react';
import { createRoot } from 'react-dom/client';
import { LoambaseProvider } from '@loambase/osdk-react';
import { App } from './App';
import { SC_COLDCHAIN_FIXTURES } from './fixtures';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LoambaseProvider fixtures={SC_COLDCHAIN_FIXTURES}>
      <App />
    </LoambaseProvider>
  </React.StrictMode>,
);
