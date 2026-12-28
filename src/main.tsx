import { migratePrivacy } from './lib/privacyMigration';
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import ErrorBoundary from "./components/ErrorBoundary";
import StorageSafety from './components/StorageSafety';
import FocusRuntime from './components/focus/FocusRuntime';
import { recoverInterruptedRestore } from './lib/restoreStartup';

const render = () => {
  try { migratePrivacy(localStorage); } catch { /* storage unavailable */ }
  mount();
};
const mount = () => ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
      <FocusRuntime />
      <StorageSafety />
    </ErrorBoundary>
  </React.StrictMode>,
);
void recoverInterruptedRestore().then(recovered => { if (recovered) window.location.reload(); else render(); }).catch(render);
