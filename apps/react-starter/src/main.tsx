import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LoambaseProvider, createAutoTransport } from '@loambase/osdk-react';
import { App } from './App';
import { REACT_STARTER_FIXTURES } from './fixtures';

const transport = createAutoTransport({
  fixtures: REACT_STARTER_FIXTURES,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LoambaseProvider transport={transport}>
      <App />
    </LoambaseProvider>
  </StrictMode>,
);
