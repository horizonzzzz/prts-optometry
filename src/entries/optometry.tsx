import { createRoot } from 'react-dom/client';
import '../styles/shared.scss';
import '../styles/optometry.scss';
import OptometryPage from '../pages/OptometryPage';

createRoot(document.querySelector('#root')!).render(<OptometryPage />);
