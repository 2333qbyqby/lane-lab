import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles.css';

const root = document.querySelector('#root');
if (!root) throw new Error('LANE LAB mount point is missing');
createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
