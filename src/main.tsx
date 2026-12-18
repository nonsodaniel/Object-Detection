import React from 'react';
import ReactDOM from 'react-dom/client';
import '@tensorflow/tfjs'; // registers WebGL + CPU backends
import App from './App';
import './index.css';

// StrictMode intentionally omitted: it double-invokes effects in dev,
// which causes the async detection loop to run twice simultaneously.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
