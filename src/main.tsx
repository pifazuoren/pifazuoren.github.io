import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
// Keep existing bookmarks useful while the new content interface awaits approval.
const legacyKeys = new Set(['about', 'research', 'interests', 'contact', 'blog', 'notes', 'wechat', 'rednote']);
const requested = new URLSearchParams(window.location.search).get('open');
if (requested?.split(',').some(key => legacyKeys.has(key.trim().toLowerCase()))) {
  window.location.replace(`/legacy/index.html${window.location.search}${window.location.hash}`);
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
}
