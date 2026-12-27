import { createRoot } from 'react-dom/client';
import '../styles/shared.scss';
import '../styles/terminal.scss';
import IndexPage from '../pages/IndexPage';

createRoot(document.querySelector('#root')!).render(<IndexPage />);
