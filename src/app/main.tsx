import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ModulePreviewFrame, PREVIEW_HASH } from '@/widgets/screen-preview';
import App from './App';
import './styles/globals.css';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  // 모듈 조립 미리 보기의 iframe 안에서는 앱 대신 생성한 사이트를 그린다 (안에서만 — 주소를 직접 열면 앱)
  <StrictMode>{window.parent !== window && window.location.hash === PREVIEW_HASH ? <ModulePreviewFrame /> : <App />}</StrictMode>,
);
