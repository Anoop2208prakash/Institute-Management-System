// client/src/layouts/MainLayout.tsx

import React, { useState, useEffect } from 'react';

import {
  Outlet,
  useNavigation,
  useLocation
} from 'react-router-dom';

import Sidebar from './Sidebar';
import Navbar from './Navbar';

// --- AUTHENTICATION CONTEXT ---

import { useAuth } from '../context/AuthContext';

import './MainLayout.scss';

// ------------------------------------------
// API CONFIGURATION
// ------------------------------------------

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

// ------------------------------------------
// NORMALIZE USER ROLE
// ------------------------------------------

const normalizeRole = (role: unknown): string => {
  let raw = '';

  if (typeof role === 'string') {
    raw = role;
  } else if (
    role &&
    typeof role === 'object' &&
    'name' in role &&
    typeof role.name === 'string'
  ) {
    raw = role.name;
  }

  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/_+/g, '_');
};

// ------------------------------------------
// MAIN LAYOUT COMPONENT
// ------------------------------------------

const MainLayout: React.FC = () => {

  // ------------------------------------------
  // 1. AUTHENTICATION CONTEXT
  // ------------------------------------------

  const {
    user,
    token,
    loading: authLoading,
    logout
  } = useAuth();

  // Get user role directly from AuthContext
  const userRole = normalizeRole(user?.role);

  // ------------------------------------------
  // 2. INITIALIZE STATE
  // ------------------------------------------

  const [theme, setTheme] = useState<string>(
    () => localStorage.getItem('theme') || 'light'
  );

  const [isSidebarOpen, setIsSidebarOpen] =
    useState<boolean>(
      () => window.innerWidth > 900
    );

  const [isMobile, setIsMobile] =
    useState<boolean>(
      () => window.innerWidth <= 900
    );

  const [isHostelResident, setIsHostelResident] =
    useState<boolean>(false);

  const navigation = useNavigation();
  const location = useLocation();

  const [prevPathname, setPrevPathname] =
    useState(location.pathname);

  const [isLoading, setIsLoading] =
    useState<boolean>(false);

  // ------------------------------------------
  // 3. AUTO-CLOSE SIDEBAR ON ROUTE CHANGE
  // ------------------------------------------
  // Mobile devices only

  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);

    if (isMobile) {
      setIsSidebarOpen(false);
    }
  }

  // ------------------------------------------
  // 4. HANDLE SCREEN RESIZE
  // ------------------------------------------

  useEffect(() => {

    const handleResize = () => {
      const mobile = window.innerWidth <= 900;

      setIsMobile(mobile);

      if (!mobile) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener(
      'resize',
      handleResize
    );

    return () => {
      window.removeEventListener(
        'resize',
        handleResize
      );
    };

  }, []);

  // ------------------------------------------
  // 5. THEME EFFECT
  // ------------------------------------------

  useEffect(() => {

    document.documentElement.setAttribute(
      'data-theme',
      theme
    );

    // Theme preference remains persistent
    // even after closing the browser tab.
    localStorage.setItem('theme', theme);

  }, [theme]);

  // ------------------------------------------
  // 6. TOGGLE THEME
  // ------------------------------------------

  const toggleTheme = () => {
    setTheme(prev =>
      prev === 'light' ? 'dark' : 'light'
    );
  };

  // ------------------------------------------
  // 7. TOGGLE SIDEBAR
  // ------------------------------------------

  const toggleSidebar = () => {
    setIsSidebarOpen(prev => !prev);
  };

  // ------------------------------------------
  // 8. FETCH HOSTEL RESIDENT STATUS
  // ------------------------------------------

  useEffect(() => {

    const controller = new AbortController();

    const fetchHostelStatus = async () => {

      // Reset previous hostel status
      setIsHostelResident(false);

      // Only authenticated students need
      // hostel allocation information.
      if (!token || userRole !== 'student') {
        return;
      }

      try {

        const hostelRes = await fetch(
          `${API_BASE_URL}/api/hostel/my-allocation`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            },
            signal: controller.signal
          }
        );

        // Ignore cancelled requests
        if (controller.signal.aborted) {
          return;
        }

        // Automatically logout if the current
        // authentication session is unauthorized.
        if (hostelRes.status === 401) {

          if (
            sessionStorage.getItem('token') === token
          ) {
            console.warn(
              'Session expired. Logging out...'
            );

            logout();
          }

          return;
        }

        // Preserve existing hostel allocation logic
        setIsHostelResident(hostelRes.ok);

      } catch (error) {

        // Ignore errors caused by request cancellation
        if (controller.signal.aborted) {
          return;
        }

        console.error(
          'Failed to load hostel allocation:',
          error
        );

        setIsHostelResident(false);
      }
    };

    void fetchHostelStatus();

    // Cancel pending API requests when the
    // component unmounts or session changes.
    return () => {
      controller.abort();
    };

  }, [token, userRole, logout]);

  // ------------------------------------------
  // 9. PAGE LOADING LOGIC
  // ------------------------------------------

  useEffect(() => {

    const isNavigating =
      navigation.state === 'loading' ||
      navigation.state === 'submitting';

    if (isNavigating) {

      const startTimer = setTimeout(
        () => setIsLoading(true),
        0
      );

      return () => {
        clearTimeout(startTimer);
      };

    } else {

      const startTimer = setTimeout(
        () => setIsLoading(true),
        0
      );

      const endTimer = setTimeout(
        () => setIsLoading(false),
        500
      );

      return () => {
        clearTimeout(startTimer);
        clearTimeout(endTimer);
      };
    }

  }, [navigation.state, location.pathname]);

  // ------------------------------------------
  // 10. AUTHENTICATION GUARD
  // ------------------------------------------

  // ProtectedRoute handles login redirection.
  // Prevent layout rendering without authentication.

  if (authLoading || !token || !user) {
    return null;
  }

  // ------------------------------------------
  // 11. MAIN APPLICATION LAYOUT
  // ------------------------------------------

  return (
    <div
      className={`app-layout ${
        isMobile ? 'mobile-view' : ''
      }`}
    >

      {/* --- MOBILE OVERLAY --- */}

      {isMobile && isSidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* --- SIDEBAR WRAPPER --- */}

      <div
        className={`sidebar-wrapper ${
          isSidebarOpen ? 'open' : 'closed'
        }`}
      >
        <Sidebar
          isOpen={isSidebarOpen}
          toggle={toggleSidebar}
          role={userRole}
          isHostelResident={isHostelResident}
        />
      </div>

      {/* --- MAIN CONTENT AREA --- */}

      <main className="main-content">

        {/* --- NAVBAR --- */}

        <Navbar
          theme={theme}
          toggleTheme={toggleTheme}
          isLoading={isLoading}
          toggleSidebar={toggleSidebar}
        />

        {/* --- PAGE CONTENT --- */}

        <div className="page-container">
          <Outlet />
        </div>

      </main>

    </div>
  );
};

export default MainLayout;