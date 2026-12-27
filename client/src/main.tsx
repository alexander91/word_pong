import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { keepWordsWhole } from './wholeWords';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

keepWordsWhole('.card-word, .review-word, .review-prompt');
