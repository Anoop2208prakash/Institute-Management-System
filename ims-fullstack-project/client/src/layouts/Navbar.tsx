// client/src/layouts/Navbar.tsx

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  FaMoon,
  FaSun,
  FaUser,
  FaSignOutAlt,
  FaBell,
  FaSearch,
  FaBars
} from 'react-icons/fa';

import LinearProgress from '@mui/material/LinearProgress';

// Authentication Context
import { useAuth } from '../context/AuthContext';

import './Navbar.scss';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

interface NavbarProps {
  theme: string;
  toggleTheme: () => void;
  isLoading: boolean;
  toggleSidebar: () => void;
}

interface UserProfile {
  name: string;
  email: string;
  avatar?: string;
  role?: string;
}

interface SearchPage {
  name: string;
  path: string;
}

const Navbar: React.FC<NavbarProps> = ({
  theme,
  toggleTheme,
  isLoading,
  toggleSidebar
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  // --- AUTHENTICATION CONTEXT ---

  const {
    token,
    user: authUser,
    logout
  } = useAuth();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // --- SEARCH STATES ---

  const [searchTerm, setSearchTerm] = useState('');
  const [searchPages, setSearchPages] = useState<SearchPage[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // --- FETCH USER PROFILE ---

  useEffect(() => {
    const controller = new AbortController();

    const fetchProfile = async () => {
      // Clear profile when authentication is unavailable
      if (!token) {
        setUser(null);
        return;
      }

      try {
        const res = await fetch(
          `${API_BASE_URL}/api/profile/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            },
            signal: controller.signal
          }
        );

        // Automatically logout if the current session is invalid
        if (res.status === 401) {
          if (
            !controller.signal.aborted &&
            sessionStorage.getItem('token') === token
          ) {
            console.warn(
              'Session expired. Logging out...'
            );

            logout();
          }

          return;
        }

        if (!res.ok) {
          throw new Error(
            `Failed to fetch profile: ${res.status}`
          );
        }

        const data: UserProfile = await res.json();

        if (!controller.signal.aborted) {
          setUser(data);
        }

      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        console.error('Profile Error:', error);
      }
    };

    void fetchProfile();

    // Cancel pending requests when component unmounts
    // or the authentication token changes
    return () => {
      controller.abort();
    };

  }, [token, logout]);

  // --- COLLECT AVAILABLE SIDEBAR PAGES ---

  const collectSearchPages = () => {
    const links = document.querySelectorAll<HTMLAnchorElement>(
      '.sidebar a[href], aside a[href], [role="navigation"] a[href]'
    );

    const pages: SearchPage[] = [];
    const uniquePaths = new Set<string>();

    links.forEach(link => {
      const href = link.getAttribute('href');

      if (!href || href.startsWith('#')) return;

      const url = new URL(href, window.location.origin);

      if (url.origin !== window.location.origin) return;

      const path = url.pathname + url.search;

      if (
        path === '/login' ||
        path === '/logout' ||
        uniquePaths.has(path)
      ) {
        return;
      }

      const name =
        link.textContent?.trim().replace(/\s+/g, ' ') ||
        link.getAttribute('aria-label') ||
        link.getAttribute('title') ||
        url.pathname
          .split('/')
          .filter(Boolean)
          .pop()
          ?.replace(/-/g, ' ');

      if (!name) return;

      uniquePaths.add(path);

      pages.push({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        path
      });
    });

    if (!uniquePaths.has('/profile')) {
      pages.push({
        name: 'My Profile',
        path: '/profile'
      });
    }

    setSearchPages(pages);
  };

  // --- FILTER MATCHING PAGES ---

  const searchValue = searchTerm.trim().toLowerCase();

  const filteredPages = searchValue
    ? searchPages
        .filter(page =>
          page.name.toLowerCase().includes(searchValue) ||
          page.path
            .replace(/[-/]/g, ' ')
            .toLowerCase()
            .includes(searchValue)
        )
        .sort((a, b) => {
          const aStarts = a.name
            .toLowerCase()
            .startsWith(searchValue);

          const bStarts = b.name
            .toLowerCase()
            .startsWith(searchValue);

          return Number(bStarts) - Number(aStarts);
        })
        .slice(0, 7)
    : [];

  // --- CLOSE DROPDOWNS WHEN CLICKING OUTSIDE ---

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsProfileOpen(false);
      }

      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener(
      'mousedown',
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleClickOutside
      );
    };

  }, []);

  // --- RESET SEARCH WHEN NAVIGATING ---

  useEffect(() => {
    setSearchTerm('');
    setIsSearchOpen(false);
    setActiveIndex(-1);
    setIsProfileOpen(false);

  }, [location.pathname, location.search]);

  // --- HANDLE SEARCH INPUT ---

  const handleSearchChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = e.target.value;

    collectSearchPages();

    setSearchTerm(value);
    setIsSearchOpen(value.trim().length > 0);
    setActiveIndex(-1);
  };

  // --- NAVIGATE TO SELECTED PAGE ---

  const handleSearchSelect = (path: string) => {
    navigate(path);

    setSearchTerm('');
    setIsSearchOpen(false);
    setActiveIndex(-1);
  };

  // --- KEYBOARD SEARCH NAVIGATION ---

  const handleSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Escape') {
      setIsSearchOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!filteredPages.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsSearchOpen(true);

      setActiveIndex(prev =>
        prev < filteredPages.length - 1
          ? prev + 1
          : 0
      );
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsSearchOpen(true);

      setActiveIndex(prev =>
        prev > 0
          ? prev - 1
          : filteredPages.length - 1
      );
    }

    if (e.key === 'Enter' && isSearchOpen) {
      e.preventDefault();

      const selectedPage =
        filteredPages[activeIndex >= 0 ? activeIndex : 0];

      if (selectedPage) {
        handleSearchSelect(selectedPage.path);
      }
    }
  };

  // --- NAVIGATE TO MY PROFILE ---

  const handleProfileClick = () => {
    setIsProfileOpen(false);
    setIsSearchOpen(false);
    setSearchTerm('');
    setActiveIndex(-1);

    navigate('/profile');
  };

  // --- PROFILE KEYBOARD ACCESSIBILITY ---

  const handleProfileKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleProfileClick();
    }
  };

  // --- LOGOUT ---

  const handleLogout = () => {
    // Close profile dropdown
    setIsProfileOpen(false);

    // Reset search state
    setIsSearchOpen(false);
    setSearchTerm('');
    setSearchPages([]);
    setActiveIndex(-1);

    // Clear local profile state
    setUser(null);

    // Centralized authentication logout
    // AuthContext handles:
    // 1. Clearing sessionStorage
    // 2. Clearing legacy localStorage authentication
    // 3. Removing Axios Authorization header
    // 4. Resetting authentication state
    // 5. Redirecting to /login
    logout();
  };

  // --- LOGOUT KEYBOARD ACCESSIBILITY ---

  const handleLogoutKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleLogout();
    }
  };

  // --- PAGE TITLE ---

  const getPageTitle = (pathname: string) => {
    if (
      pathname === '/' ||
      pathname.includes('/dashboard')
    ) {
      return 'Dashboard';
    }

    const cleanPath = pathname
      .split('/')
      .filter(Boolean)
      .pop()
      ?.replace(/-/g, ' ');

    return cleanPath
      ? cleanPath.charAt(0).toUpperCase() +
          cleanPath.slice(1)
      : 'Home';
  };

  const currentTitle = getPageTitle(location.pathname);

  // --- USER PROFILE FALLBACK ---

  const displayName = user?.name || 'User';

  const displayEmail =
    user?.email || authUser?.email || '';

  // --- CLOUDINARY AVATAR ---

  const fallbackAvatar =
    `https://ui-avatars.com/api/?name=${
      encodeURIComponent(displayName)
    }&background=0D8ABC&color=fff`;

  const avatarUrl = user?.avatar || fallbackAvatar;

  return (
    <header className="navbar">

      {/* --- LEFT ACTIONS --- */}

      <div
        className="navbar-left"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}
      >
        <button
          className="icon-btn mobile-menu-btn"
          onClick={toggleSidebar}
        >
          <FaBars />
        </button>

        <div>
          <span className="breadcrumb">
            IMS &gt; {currentTitle}
          </span>
        </div>
      </div>

      {/* --- CENTER SEARCH --- */}

      <div className="navbar-center">
        <div
          className="global-search"
          ref={searchRef}
          style={{ position: 'relative' }}
        >
          <FaSearch />

          <input
            placeholder="Search..."
            value={searchTerm}
            onChange={handleSearchChange}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => {
              collectSearchPages();

              if (searchTerm.trim()) {
                setIsSearchOpen(true);
              }
            }}
            autoComplete="off"
            aria-label="Search pages"
            role="combobox"
            aria-expanded={isSearchOpen && !!searchValue}
            aria-controls="navbar-search-results"
            aria-autocomplete="list"
            aria-activedescendant={
              isSearchOpen && activeIndex >= 0
                ? `search-page-${activeIndex}`
                : undefined
            }
          />

          {/* --- SEARCH RESULTS --- */}

          {isSearchOpen && searchValue && (
            <div
              id="navbar-search-results"
              role="listbox"
              aria-label="Matching pages"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                minWidth: '220px',
                backgroundColor: 'var(--card-bg, Canvas)',
                color: 'var(--text-color, CanvasText)',
                border: '1px solid var(--border-color, #ddd)',
                borderRadius: '8px',
                boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                zIndex: 1000,
                maxHeight: '300px',
                overflowY: 'auto',
                padding: '5px'
              }}
            >
              {filteredPages.length > 0 ? (
                filteredPages.map((page, index) => (
                  <div
                    key={page.path}
                    id={`search-page-${index}`}
                    role="option"
                    aria-selected={activeIndex === index}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() =>
                      handleSearchSelect(page.path)
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '11px 12px',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      backgroundColor:
                        activeIndex === index
                          ? 'var(--hover-bg, rgba(128,128,128,0.12))'
                          : 'transparent'
                    }}
                  >
                    <FaSearch
                      style={{
                        fontSize: '12px',
                        opacity: 0.6
                      }}
                    />

                    <span>{page.name}</span>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: '12px',
                    fontSize: '13px',
                    textAlign: 'center',
                    color: 'var(--text-muted-color, #888)'
                  }}
                >
                  No pages found.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* --- RIGHT ACTIONS --- */}

      <div className="navbar-right">

        {/* --- THEME SWITCHER --- */}

        <button
          className="icon-btn"
          onClick={toggleTheme}
          title="Switch Theme"
        >
          {theme === 'light' ? <FaMoon /> : <FaSun />}
        </button>

        {/* --- NOTIFICATIONS --- */}

        <button
          className="icon-btn has-notification"
          title="Notifications"
        >
          <FaBell />
        </button>

        <div className="divider"></div>

        {/* --- PROFILE MENU --- */}

        <div className="profile-menu" ref={dropdownRef}>

          <div
            className="profile-trigger"
            onClick={() =>
              setIsProfileOpen(prev => !prev)
            }
          >
            <img
              src={avatarUrl}
              alt="Profile"
              onError={e => {
                if (e.currentTarget.src !== fallbackAvatar) {
                  e.currentTarget.src = fallbackAvatar;
                }
              }}
            />
          </div>

          {/* --- PROFILE DROPDOWN --- */}

          <div
            className={`dropdown-content ${
              isProfileOpen ? 'open' : ''
            }`}
          >

            {/* --- CLICKABLE PROFILE HEADER --- */}

            <div
              className="dropdown-header"
              onClick={handleProfileClick}
              onKeyDown={handleProfileKeyDown}
              role="link"
              tabIndex={isProfileOpen ? 0 : -1}
              title="View My Profile"
              aria-label="View My Profile"
              style={{
                cursor: 'pointer'
              }}
            >
              <p>{displayName}</p>
              <span>{displayEmail}</span>
            </div>

            {/* --- MY PROFILE --- */}

            <div
              className="menu-item"
              onClick={handleProfileClick}
              onKeyDown={handleProfileKeyDown}
              role="link"
              tabIndex={isProfileOpen ? 0 : -1}
            >
              <FaUser /> My Profile
            </div>

            {/* --- SIGN OUT --- */}

            <div
              className="menu-item logout"
              onClick={handleLogout}
              onKeyDown={handleLogoutKeyDown}
              role="button"
              tabIndex={isProfileOpen ? 0 : -1}
            >
              <FaSignOutAlt /> Sign Out
            </div>

          </div>
        </div>
      </div>

      {/* --- PAGE LOADING INDICATOR --- */}

      {isLoading && (
        <div className="loader-container">
          <LinearProgress
            sx={{
              height: 2,
              backgroundColor: 'transparent',
              '& .MuiLinearProgress-bar': {
                backgroundColor: 'var(--primary-color)'
              }
            }}
          />
        </div>
      )}

    </header>
  );
};

export default Navbar;