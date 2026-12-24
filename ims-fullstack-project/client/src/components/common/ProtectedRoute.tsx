// client/src/components/common/ProtectedRoute.tsx

import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { useAuth } from '../../context/AuthContext';

// ------------------------------------------
// PROTECTED ROUTE INTERFACE
// ------------------------------------------
interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

// ------------------------------------------
// NORMALIZE USER ROLE
// ------------------------------------------
const normalizeRole = (role: unknown): string => {
  const raw =
    typeof role === 'string'
      ? role
      : (role as { name?: string } | null | undefined)
          ?.name || '';

  return raw
    .toUpperCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

// ------------------------------------------
// CHECK JWT TOKEN EXPIRATION
// ------------------------------------------
const isTokenExpired = (token: string): boolean => {
  try {
    const parts = token.split('.');

    if (parts.length !== 3) {
      return true;
    }

    // Convert Base64URL to Base64
    const base64 = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    // Add required Base64 padding
    const paddedBase64 = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      '='
    );

    const payload = JSON.parse(
      atob(paddedBase64)
    );

    // Reject invalid JWT payload
    if (!payload || typeof payload !== 'object') {
      return true;
    }

    // Preserve support for tokens without expiration
    if (payload.exp === undefined) {
      return false;
    }

    // Validate expiration value
    if (
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp)
    ) {
      return true;
    }

    // Check whether token has expired
    return Date.now() >= payload.exp * 1000;

  } catch {
    return true;
  }
};

// ------------------------------------------
// PROTECTED ROUTE COMPONENT
// ------------------------------------------
const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles
}) => {

  const location = useLocation();

  // Get authentication state from AuthContext
  const {
    user,
    token,
    loading,
    logout
  } = useAuth();

  // ------------------------------------------
  // CHECK AUTHENTICATION STATUS
  // ------------------------------------------
  const tokenExpired = token
    ? isTokenExpired(token)
    : false;

  const invalidSession =
    !loading &&
    Boolean(token) &&
    (tokenExpired || !user);

  // ------------------------------------------
  // CLEAR INVALID OR EXPIRED SESSION
  // ------------------------------------------
  useEffect(() => {
    if (invalidSession) {
      logout();
    }
  }, [invalidSession, logout]);

  // ------------------------------------------
  // WAIT FOR AUTHENTICATION INITIALIZATION
  // ------------------------------------------
  if (loading) {
    return null;
  }

  // ------------------------------------------
  // CHECK TOKEN AND USER
  // ------------------------------------------
  if (!token || !user || tokenExpired) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname
        }}
      />
    );
  }

  // ------------------------------------------
  // ROLE-BASED ACCESS CONTROL
  // ------------------------------------------
  if (allowedRoles && allowedRoles.length > 0) {

    const currentRole = normalizeRole(
      user.role
    );

    const permittedRoles = allowedRoles.map(
      normalizeRole
    );

    // Redirect unauthorized users
    if (!permittedRoles.includes(currentRole)) {
      return (
        <Navigate
          to="/dashboard"
          replace
        />
      );
    }
  }

  // ------------------------------------------
  // AUTHENTICATED AND AUTHORIZED USER
  // ------------------------------------------
  return <>{children}</>;
};

export default ProtectedRoute;