import { migratePrivacy } from '../src/lib/privacyMigration';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './App.css';

try { migratePrivacy(localStorage); } catch { /* storage unavailable */ }
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
