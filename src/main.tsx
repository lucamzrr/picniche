import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { consumeAuthRedirect } from './lib/supabase';
import './styles.css';

// Retour de Google / lien reçu par e-mail : on récupère la session avant d'afficher l'app.
consumeAuthRedirect()
  .catch(() => null)
  .finally(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  });
