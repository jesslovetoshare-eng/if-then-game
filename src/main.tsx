import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './v1/ui/App';
import './v1/ui/v1.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
