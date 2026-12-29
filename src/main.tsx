import '@fontsource-variable/overpass/wght.css';
import '@tensorpass/aiconnect-react/styles.css';
import './styles.css';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Development only: a model on this computer stands in for AI Wallet (dev/localWallet.ts). It has to be on the page
// before the client looks for a wallet, so the client loads after it.
if (import.meta.env.DEV && import.meta.env.VITE_LOCAL_MODEL) {
  const { installLocalWallet } = await import('../dev/localWallet.ts');
  installLocalWallet(import.meta.env.VITE_LOCAL_MODEL, import.meta.env.VITE_LOCAL_MODEL_NAME);
}

const [{ App }, { client }] = await Promise.all([import('./demo/App.tsx'), import('./demo/connection.ts')]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AiConnectProvider client={client}><App /></AiConnectProvider>
  </StrictMode>,
);
