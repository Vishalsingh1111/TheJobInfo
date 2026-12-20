import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import '../../Admin/src/shared/design-tokens.css';
import './index.css';
import { BrowserRouter } from 'react-router-dom';



ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>


    <div className='dark:bg-gray-950 dark:text-white bg-white'>
      <App />
    </div>


  </BrowserRouter>
);
