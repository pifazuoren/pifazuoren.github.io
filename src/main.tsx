import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { FinderDesktop } from './finder/FinderDesktop';
import './styles.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{window.location.pathname === '/dev/finder' ? <main className="finder-playground"><FinderDesktop/></main> : <App/>}</React.StrictMode>);
