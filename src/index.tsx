import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/app.css';
import './styles/upgrade.css';
import './styles/sync.css';
import App from './App';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Élément #root introuvable dans public/index.html');
}

const root = ReactDOM.createRoot(container);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);