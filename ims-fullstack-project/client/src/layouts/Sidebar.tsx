// client/src/layouts/Sidebar.tsx

import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';

import {
  FaHome,
  FaIdCard,
  FaUserPlus,
  FaUsers,
  FaChalkboardTeacher,
  FaLayerGroup,
  FaBook,
  FaCalendarAlt,
  FaBoxOpen,
  FaShoppingCart,
  FaBullhorn,
  FaClipboardList,
  FaIdBadge,
  FaCheckSquare,
  FaPenNib,
  FaEnvelopeOpenText,
  FaHotel,
  FaBed,
  FaUserShield,
  FaTicketAlt,
  FaChevronLeft,
  FaChevronRight
} from 'react-icons/fa';

// --- AUTHENTICATION CONTEXT ---

import { useAuth } from '../context/AuthContext';

import './Sidebar.scss';

// --- THEME BASED LOGOS ---

import lightModeLogo from '../assets/image/banner-logo.png';
import darkModeLogo from '../assets/image/banner-logo-light.png';

// --- COLLAPSED SIDEBAR LOGO ---

import collapsedLogo from '../assets/image/logo.png';

// --- INTERFACES ---

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  roles: string[];
  hideIf?: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

interface SidebarProps {
  isOpen: boolean;
  toggle: () => void;
  role: string;
  isHostelResident?: boolean;
}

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

// --- GET CURRENT THEME ---

const getCurrentTheme = (): boolean => {
  return (
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    document.body.getAttribute('data-theme') === 'dark'
  );
};

// --- MAIN SIDEBAR COMPONENT ---

const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  toggle,
  role,
  isHostelResident = false
}) => {

  // ------------------------------------------
  // AUTHENTICATION CONTEXT
  // ------------------------------------------

  const {
    user,
    token,
    loading
  } = useAuth();

  // Get authenticated role from AuthContext.
  // Preserve compatibility with MainLayout props.

  const currentRole = normalizeRole(user?.role || role);

  // --- THEME STATE ---

  const [isDarkMode, setIsDarkMode] = useState<boolean>(
    getCurrentTheme
  );

  // --- WATCH THEME CHANGES ---

  useEffect(() => {
    const updateTheme = () => {
      setIsDarkMode(getCurrentTheme());
    };

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    updateTheme();

    return () => {
      observer.disconnect();
    };
  }, []);

  // ------------------------------------------
  // SELECT LOGO BASED ON SIDEBAR STATE & THEME
  // ------------------------------------------

  const currentLogo = !isOpen
    ? collapsedLogo
    : isDarkMode
      ? darkModeLogo
      : lightModeLogo;

  // --- SIDEBAR MENU GROUPS ---

  const menuGroups: MenuGroup[] = [
    {
      title: 'General',
      items: [
        {
          path: '/dashboard',
          label: 'Dashboard',
          icon: <FaHome />,
          roles: ['all']
        },
        {
          path: '/id-card',
          label: 'ID Card',
          icon: <FaIdCard />,
          roles: ['all']
        },
        {
          path: '/announcements',
          label: 'Announcements',
          icon: <FaBullhorn />,
          roles: ['all']
        }
      ]
    },
    {
      title: 'Admission',
      items: [
        {
          path: '/new-admission',
          label: 'New Admission',
          icon: <FaUserPlus />,
          roles: ['administrator', 'super_admin', 'admin']
        },
        {
          path: '/view-admission',
          label: 'View Admission',
          icon: <FaUsers />,
          roles: ['administrator', 'super_admin', 'admin']
        },
        {
          path: '/inquiries',
          label: 'Inquiries (Leads)',
          icon: <FaEnvelopeOpenText />,
          roles: ['administrator', 'super_admin', 'admin']
        }
      ]
    },
    {
      title: 'Academic Management',
      items: [
        {
          path: '/programs',
          label: 'Programs',
          icon: <FaLayerGroup />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/semesters',
          label: 'Semesters',
          icon: <FaCalendarAlt />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/subjects',
          label: 'Subjects',
          icon: <FaBook />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/exams',
          label: 'Exams',
          icon: <FaClipboardList />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/staff',
          label: 'Staff',
          icon: <FaChalkboardTeacher />,
          roles: ['admin', 'super_admin', 'administrator']
        }
      ]
    },
    {
      title: 'Hostel & Residence',
      items: [

        // --- WARDEN / ADMIN ITEMS ---

        {
          path: '/hostel-management',
          label: 'Manage Hostel',
          icon: <FaHotel />,
          roles: ['super_admin', 'admin', 'warden']
        },
        {
          path: '/room-allocation',
          label: 'Room Allocation',
          icon: <FaBed />,
          roles: ['super_admin', 'admin', 'warden']
        },
        {
          path: '/view-students',
          label: 'Hostel Students',
          icon: <FaUsers />,
          roles: ['super_admin', 'admin', 'warden']
        },
        {
          path: '/manage-gatepasses',
          label: 'Manage Gatepasses',
          icon: <FaUserShield />,
          roles: ['super_admin', 'admin', 'warden']
        },
        {
          path: '/view-complaints',
          label: 'View Complaints',
          icon: <FaEnvelopeOpenText />,
          roles: ['super_admin', 'admin', 'warden']
        },

        // --- STUDENT ITEMS ---

        {
          path: '/hostel-portal',
          label: 'My Residence',
          icon: <FaHotel />,
          roles: ['student'],
          hideIf:
            currentRole === 'student' &&
            !isHostelResident
        },
        {
          path: '/my-complaints',
          label: 'My Complaints',
          icon: <FaEnvelopeOpenText />,
          roles: ['student']
        },
        {
          path: '/apply-gatepass',
          label: 'Apply Gate Pass',
          icon: <FaTicketAlt />,
          roles: ['student']
        }
      ]
    },
    {
      title: 'Inventory & Store',
      items: [
        {
          path: '/inventory',
          label: 'Inventory',
          icon: <FaBoxOpen />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/orders',
          label: 'Orders',
          icon: <FaShoppingCart />,
          roles: ['admin', 'super_admin', 'administrator']
        },
        {
          path: '/stationery',
          label: 'Stationery Store',
          icon: <FaBoxOpen />,
          roles: ['student', 'teacher']
        },
        {
          path: '/my-orders',
          label: 'My Orders',
          icon: <FaShoppingCart />,
          roles: ['student', 'teacher']
        }
      ]
    },
    {
      title: 'Teacher Zone',
      items: [
        {
          path: '/teacher-subjects',
          label: 'My Subjects',
          icon: <FaChalkboardTeacher />,
          roles: ['teacher', 'super_admin']
        },
        {
          path: '/attendance',
          label: 'Attendance',
          icon: <FaCheckSquare />,
          roles: ['teacher', 'super_admin']
        },
        {
          path: '/online-tests',
          label: 'Online Tests',
          icon: <FaClipboardList />,
          roles: ['teacher', 'super_admin']
        },
        {
          path: '/enter-marks',
          label: 'Enter Marks',
          icon: <FaPenNib />,
          roles: ['teacher', 'super_admin']
        }
      ]
    },
    {
      title: 'Student Zone',
      items: [
        {
          path: '/my-subjects',
          label: 'My Subjects',
          icon: <FaBook />,
          roles: ['student']
        },
        {
          path: '/my-attendance',
          label: 'Attendance',
          icon: <FaCheckSquare />,
          roles: ['student']
        },
        {
          path: '/my-results',
          label: 'Results',
          icon: <FaPenNib />,
          roles: ['student']
        },
        {
          path: '/my-invoices',
          label: 'Invoices',
          icon: <FaClipboardList />,
          roles: ['student']
        },
        {
          path: '/admit-card',
          label: 'Admit Card',
          icon: <FaIdCard />,
          roles: ['student']
        }
      ]
    },
    {
      title: 'Library',
      items: [
        {
          path: '/books',
          label: 'Manage Books',
          icon: <FaBook />,
          roles: ['librarian', 'super_admin']
        },
        {
          path: '/loans',
          label: 'Manage Loans',
          icon: <FaClipboardList />,
          roles: ['librarian', 'super_admin']
        },
        {
          path: '/library-catalog',
          label: 'Catalog',
          icon: <FaBook />,
          roles: ['teacher', 'student']
        }
      ]
    },
    {
      title: 'System',
      items: [
        {
          path: '/roles',
          label: 'Roles & Permissions',
          icon: <FaIdBadge />,
          roles: ['super_admin']
        },
        {
          path: '/activity-logs',
          label: 'System Logs',
          icon: <FaUserShield />,
          roles: ['super_admin']
        }
      ]
    }
  ];

  // ------------------------------------------
  // CHECK INDIVIDUAL MENU ITEM VISIBILITY
  // ------------------------------------------

  const isMenuItemVisible = (item: MenuItem): boolean => {

    if (item.hideIf) {
      return false;
    }

    const allowedRoles = item.roles.map(normalizeRole);

    return (
      allowedRoles.includes('all') ||
      allowedRoles.includes(currentRole)
    );
  };

  // --- CHECK VISIBLE MENU ITEMS ---

  const hasVisibleItems = (groupItems: MenuItem[]) => {
    return groupItems.some(isMenuItemVisible);
  };

  // --- TOGGLE BUTTON LABEL ---

  const toggleLabel = isOpen
    ? 'Collapse sidebar'
    : 'Expand sidebar';

  // ------------------------------------------
  // AUTHENTICATION GUARD
  // ------------------------------------------

  // ProtectedRoute handles login redirection.
  // Sidebar should not render without authentication.

  if (loading || !token || !user) {
    return null;
  }

  return (
    <aside
      className={`sidebar ${!isOpen ? 'collapsed' : ''}`}
      aria-label="Main sidebar"
    >

      {/* --- SIDEBAR HEADER --- */}

      <div className="sidebar-header">

        <div className="logo-area">

          {/* --- DYNAMIC SIDEBAR LOGO --- */}

          <img
            src={currentLogo}
            alt="IMS"
            draggable={false}
          />

        </div>

        {/* --- COLLAPSE / EXPAND BUTTON --- */}

        <button
          type="button"
          className="toggle-btn"
          onClick={toggle}
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={isOpen}
          aria-controls="sidebar-navigation"
        >
          {isOpen ? (
            <FaChevronLeft />
          ) : (
            <FaChevronRight />
          )}
        </button>

      </div>

      {/* --- SIDEBAR NAVIGATION --- */}

      <nav
        id="sidebar-navigation"
        className="sidebar-nav"
        aria-label="Main navigation"
      >

        {menuGroups.map(group => (

          hasVisibleItems(group.items) && (

            <div
              key={group.title}
              className="menu-group"
            >

              <div className="menu-group-title">
                {group.title}
              </div>

              {group.items
                .filter(isMenuItemVisible)
                .map(item => (

                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? 'active' : ''}`
                    }
                    title={!isOpen ? item.label : undefined}
                    aria-label={item.label}
                  >

                    {item.icon}

                    <span>{item.label}</span>

                  </NavLink>

                ))}

            </div>

          )

        ))}

      </nav>

    </aside>
  );
};

export default Sidebar;