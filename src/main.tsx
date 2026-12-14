import React from 'react';
import ReactDOM from 'react-dom/client';
import '@tensorflow/tfjs'; // registers WebGL + CPU backends
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
