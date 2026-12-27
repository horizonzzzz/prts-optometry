import { createRoot } from 'react-dom/client';
import '../styles/main.scss';
import '../styles/terminal.scss';
import LegacyDomPage from '../pages/LegacyDomPage';

createRoot(document.querySelector('#root')!).render(
  <>
    <LegacyDomPage />
    <a className="terminal-index-link" href="/">← INDEX</a>
  </>,
);
