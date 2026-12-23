import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
window.FTBEVServiceCheck = d => d?.schemaVersion === 1 && d.bookmaker === 'fanduel' && d.fixtures && typeof d.fixtures === 'object' && Object.values(d.fixtures).every(e => e?.fixture && Array.isArray(e.quotes));
createRoot(document.getElementById('root')).render(<App />);
