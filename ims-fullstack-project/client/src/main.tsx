// client/src/main.tsx

import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';

import { router } from './router';
import { AuthProvider } from './context/AuthContext';

import './styles/main.scss';

// ------------------------------------------
// APPLICATION ROOT
// ------------------------------------------
ReactDOM.createRoot(
  document.getElementById('root')!
).render(
  <React.StrictMode>

    {/* Global Authentication Provider */}
    <AuthProvider>

      {/* Application Router */}
      <RouterProvider router={router} />

    </AuthProvider>

  </React.StrictMode>
);