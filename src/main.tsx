import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

(window as unknown as { __WAYFINDER_MOUNTED__?: boolean }).__WAYFINDER_MOUNTED__ = true;

createRoot(document.getElementById('root')!).render(<App />);
