// client/src/context/AuthContext.tsx

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode
} from 'react';

import axios, {
  type AxiosResponse,
  type AxiosError
} from 'axios';

// ------------------------------------------
// USER INTERFACE
// ------------------------------------------
export interface User {
  id: string;
  email: string;
  role: string;
}

// ------------------------------------------
// AUTH CONTEXT INTERFACE
// ------------------------------------------
interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

// ------------------------------------------
// CREATE AUTH CONTEXT
// ------------------------------------------
const AuthContext = createContext<
  AuthContextType | undefined
>(undefined);

// ------------------------------------------
// CLEAR AUTHENTICATION STORAGE
// ------------------------------------------
const clearAuthStorage = () => {
  // Clear current session
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');

  // Clear old persistent authentication data
  localStorage.removeItem('token');
  localStorage.removeItem('user');

  // Remembered email and theme remain unchanged
};

// ------------------------------------------
// AUTH PROVIDER
// ------------------------------------------
export const AuthProvider: React.FC<{
  children: ReactNode;
}> = ({ children }) => {

  const [user, setUser] = useState<User | null>(null);

  const [token, setToken] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  // ------------------------------------------
  // 1. INITIALIZE AUTHENTICATION STATE
  // ------------------------------------------
  useEffect(() => {
    const initAuth = () => {
      try {
        // Remove old persistent authentication data
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        // Read authentication from sessionStorage
        const storedToken =
          sessionStorage.getItem('token');

        const storedUser =
          sessionStorage.getItem('user');

        if (storedToken && storedUser) {
          const parsedUser = JSON.parse(storedUser) as User;

          // Validate stored user data
          if (
            !parsedUser ||
            !parsedUser.id ||
            !parsedUser.email ||
            !parsedUser.role
          ) {
            throw new Error('Invalid stored user data');
          }

          // Configure Axios authorization header
          axios.defaults.headers.common[
            'Authorization'
          ] = `Bearer ${storedToken}`;

          // Restore authentication state
          setToken(storedToken);
          setUser(parsedUser);

        } else {
          clearAuthStorage();

          delete axios.defaults.headers.common[
            'Authorization'
          ];

          setToken(null);
          setUser(null);
        }

      } catch (error) {
        console.error(
          'Failed to initialize authentication:',
          error
        );

        clearAuthStorage();

        delete axios.defaults.headers.common[
          'Authorization'
        ];

        setToken(null);
        setUser(null);

      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // ------------------------------------------
  // 2. LOGOUT FUNCTION
  // ------------------------------------------
  const logout = useCallback(() => {

    // Remove token and user from storage
    clearAuthStorage();

    // Remove Axios authorization header
    delete axios.defaults.headers.common[
      'Authorization'
    ];

    // Reset authentication state
    setToken(null);
    setUser(null);

    // Redirect to login page
    if (window.location.pathname !== '/login') {
      window.location.replace('/login');
    }

  }, []);

  // ------------------------------------------
  // 3. LOGIN FUNCTION
  // ------------------------------------------
  const login = useCallback(
    (newToken: string, newUser: User) => {

      // Remove old persistent authentication data
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Save authentication for current browser tab
      sessionStorage.setItem(
        'token',
        newToken
      );

      sessionStorage.setItem(
        'user',
        JSON.stringify(newUser)
      );

      // Set Axios authorization immediately
      axios.defaults.headers.common[
        'Authorization'
      ] = `Bearer ${newToken}`;

      // Update authentication state
      setToken(newToken);
      setUser(newUser);

    },
    []
  );

  // ------------------------------------------
  // 4. AXIOS INTERCEPTOR
  // ------------------------------------------
  // Automatically logout when the server returns
  // 401 Unauthorized for the current session.

  useEffect(() => {

    // Configure default authorization header
    if (token) {
      axios.defaults.headers.common[
        'Authorization'
      ] = `Bearer ${token}`;

    } else {
      delete axios.defaults.headers.common[
        'Authorization'
      ];
    }

    // Successful response interceptor
    const responseInterceptor = (
      response: AxiosResponse
    ) => response;

    // Error response interceptor
    const errorInterceptor = (
      error: AxiosError
    ) => {

      const status = error.response?.status;

      const currentToken =
        sessionStorage.getItem('token');

      const requestToken =
        error.config?.headers?.Authorization;

      // Logout only for an unauthorized request
      // belonging to the current authenticated session.
      if (
        status === 401 &&
        currentToken &&
        requestToken === `Bearer ${currentToken}`
      ) {
        console.warn(
          'Session expired. Logging out...'
        );

        logout();
      }

      return Promise.reject(error);
    };

    // Register Axios interceptor
    const interceptorId =
      axios.interceptors.response.use(
        responseInterceptor,
        errorInterceptor
      );

    // Remove interceptor when component unmounts
    return () => {
      axios.interceptors.response.eject(
        interceptorId
      );
    };

  }, [token, logout]);

  // ------------------------------------------
  // AUTH CONTEXT PROVIDER
  // ------------------------------------------
  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

// ------------------------------------------
// CUSTOM AUTHENTICATION HOOK
// ------------------------------------------
export const useAuth = () => {

  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider'
    );
  }

  return context;
};