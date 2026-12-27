import { createRoot } from 'react-dom/client';
import '../styles/shared.scss';
import '../styles/m3.scss';
import M3RescuePage from '../pages/M3RescuePage';

createRoot(document.querySelector('#root')!).render(<M3RescuePage />);
