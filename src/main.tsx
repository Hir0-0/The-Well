import { createRoot } from 'react-dom/client';
import './i18n';
import App from './App.tsx';
import './index.css';
import { getStoredRenderMode, hasStoredRenderMode } from './renderCommon/renderConfig';

const initialRenderMode = getStoredRenderMode();
const hasChosenRenderMode = hasStoredRenderMode();

createRoot(document.getElementById('root')!).render(
  <App initialRenderMode={initialRenderMode} initialHasChosenRenderMode={hasChosenRenderMode} />
);
