// client/src/pages/auth/Login.tsx

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  FaEnvelope,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaArrowRight,
  FaCheckCircle,
  FaShieldAlt,
  FaGraduationCap,
  FaClipboardCheck,
  FaBookOpen,
  FaSpinner
} from 'react-icons/fa';

import FeedbackAlert from '../../components/common/FeedbackAlert';
import { type AlertColor } from '@mui/material/Alert';
import { useAuth } from '../../context/AuthContext';

import logo from '../../assets/image/logo.png';
import './Login.scss';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  // --- FORM STATE ---
  const [credentials, setCredentials] = useState({
    email: localStorage.getItem('rememberedEmail') || '',
    password: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [rememberMe, setRememberMe] = useState(
    () => Boolean(localStorage.getItem('rememberedEmail'))
  );

  const [errors, setErrors] = useState({
    email: '',
    password: ''
  });

  // --- TOAST ALERT STATE ---
  const [alertInfo, setAlertInfo] = useState<{
    show: boolean;
    type: AlertColor;
    msg: string;
  }>({
    show: false,
    type: 'error',
    msg: ''
  });

  // ------------------------------------------
  // VALIDATE LOGIN FORM
  // ------------------------------------------
  const validate = (): boolean => {
    let isValid = true;

    const newErrors = {
      email: '',
      password: ''
    };

    if (!credentials.email.trim()) {
      newErrors.email = 'Email address is required';
      isValid = false;
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        credentials.email.trim()
      )
    ) {
      newErrors.email = 'Please enter a valid email';
      isValid = false;
    }

    if (!credentials.password) {
      newErrors.password = 'Password is required';
      isValid = false;
    }

    setErrors(newErrors);

    return isValid;
  };

  // ------------------------------------------
  // HANDLE INPUT CHANGE
  // ------------------------------------------
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value } = e.target;

    setCredentials(prev => ({
      ...prev,
      [name]: value
    }));

    setErrors(prev => ({
      ...prev,
      [name]: ''
    }));
  };

  // ------------------------------------------
  // HANDLE LOGIN SUBMISSION
  // ------------------------------------------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading || !validate()) return;

    setLoading(true);

    setAlertInfo(prev => ({
      ...prev,
      show: false
    }));

    let loginSucceeded = false;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            email: credentials.email.trim(),
            password: credentials.password
          })
        }
      );

      const contentType =
        response.headers.get('content-type') || '';

      if (!contentType.includes('application/json')) {
        throw new Error(
          'Invalid response received from server.'
        );
      }

      const data = await response.json();

      if (!response.ok) {
        setAlertInfo({
          show: true,
          type: 'error',
          msg:
            data.message ||
            'Invalid email or password.'
        });

        return;
      }

      if (
        typeof data.token !== 'string' ||
        !data.token ||
        !data.user
      ) {
        throw new Error(
          'Invalid authentication response.'
        );
      }

      // ------------------------------------------
      // REMEMBER EMAIL ONLY
      // ------------------------------------------
      // Email remains saved after closing the browser.
      // Password and authentication token are not
      // stored permanently.

      if (rememberMe) {
        localStorage.setItem(
          'rememberedEmail',
          credentials.email.trim()
        );
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      // ------------------------------------------
      // UPDATE AUTHENTICATION CONTEXT
      // ------------------------------------------
      // AuthContext must store the token and user
      // using sessionStorage instead of localStorage.

      login(data.token, data.user);

      // Remove old persistent authentication data.
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      loginSucceeded = true;

      setAlertInfo({
        show: true,
        type: 'success',
        msg: 'Login successful! Redirecting...'
      });

      setTimeout(() => {
        navigate('/dashboard', {
          replace: true
        });
      }, 800);

    } catch (error) {
      console.error('Login Error:', error);

      setAlertInfo({
        show: true,
        type: 'error',
        msg:
          error instanceof TypeError
            ? 'Unable to connect to server.'
            : error instanceof Error
              ? error.message
              : 'Something went wrong. Please try again.'
      });

    } finally {
      if (!loginSucceeded) {
        setLoading(false);
      }
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="login-page">

      {/* --- TOAST ALERT --- */}
      <FeedbackAlert
        isOpen={alertInfo.show}
        type={alertInfo.type}
        message={alertInfo.msg}
        onClose={() =>
          setAlertInfo(prev => ({
            ...prev,
            show: false
          }))
        }
      />

      {/* -----------------------------------
          LEFT SIDE: BRAND SECTION
      ----------------------------------- */}
      <div className="login-banner">

        {/* --- BACKGROUND DECORATIONS --- */}
        <div className="banner-decoration decoration-one" />
        <div className="banner-decoration decoration-two" />
        <div className="banner-decoration decoration-three" />

        {/* --- BRAND HEADER --- */}
        <div className="banner-brand">
          <div className="brand-logo">
            <img src={logo} alt="IMS Logo" />
          </div>

          <div className="brand-text">
            <h2>IMS Pro</h2>
            <span>Institute Management System</span>
          </div>
        </div>

        {/* --- MAIN BANNER CONTENT --- */}
        <div className="banner-content">

          <div className="platform-badge">
            <span className="status-dot" />
            SMART EDUCATION PLATFORM
          </div>

          <h1>
            Manage smarter.
            <br />
            <span>Learn better.</span>
          </h1>

          <p>
            One connected platform for your entire
            academic ecosystem. Simplify administration,
            empower educators and enhance student success.
          </p>

          {/* --- PLATFORM FEATURES --- */}
          <div className="banner-features">

            <div className="feature-item">
              <div className="feature-icon">
                <FaGraduationCap />
              </div>

              <div className="feature-text">
                <h4>Academic Management</h4>
                <span>
                  Manage students, teachers and classes.
                </span>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">
                <FaClipboardCheck />
              </div>

              <div className="feature-text">
                <h4>Smart Attendance</h4>
                <span>
                  Track attendance and academic progress.
                </span>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon">
                <FaBookOpen />
              </div>

              <div className="feature-text">
                <h4>Online Examinations</h4>
                <span>
                  Conduct and manage digital assessments.
                </span>
              </div>
            </div>

          </div>

          {/* --- VERSION BADGE --- */}
          <div className="feature-pill">
            <FaCheckCircle />
            <span>v2.0 Now Live</span>
            <span className="version-description">
              with Online Exams
            </span>
          </div>

        </div>

        {/* --- BANNER FOOTER --- */}
        <div className="banner-footer">
          <span>
            © {currentYear} IMS Pro. All rights reserved.
          </span>

          <div className="footer-security">
            <FaShieldAlt />
            Secure Platform
          </div>
        </div>

      </div>

      {/* -----------------------------------
          RIGHT SIDE: LOGIN FORM
      ----------------------------------- */}
      <div className="login-form-container">

        {/* --- MOBILE BRAND --- */}
        <div className="mobile-brand">
          <div className="mobile-logo">
            <img src={logo} alt="IMS Logo" />
          </div>

          <h2>IMS Pro</h2>

          <p>Institute Management System</p>
        </div>

        <div className="login-box">

          {/* --- FORM HEADER --- */}
          <div className="header">

            <div className="login-badge">
              <FaShieldAlt />
              Secure Login
            </div>

            <h2>Welcome back</h2>

            <p>
              Sign in to continue to your workspace.
            </p>

          </div>

          {/* --- LOGIN FORM --- */}
          <form
            onSubmit={handleSubmit}
            noValidate
          >

            {/* --- EMAIL INPUT --- */}
            <div className="input-group">

              <label htmlFor="email">
                Email address
              </label>

              <div className="input-wrapper">

                <FaEnvelope />

                <input
                  id="email"
                  type="email"
                  name="email"
                  className={errors.email ? 'error' : ''}
                  value={credentials.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  autoComplete="username"
                  disabled={loading}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={
                    errors.email
                      ? 'email-error'
                      : undefined
                  }
                />

              </div>

              {errors.email && (
                <span
                  id="email-error"
                  className="error-msg"
                  role="alert"
                >
                  {errors.email}
                </span>
              )}

            </div>

            {/* --- PASSWORD INPUT --- */}
            <div className="input-group">

              <label htmlFor="password">
                Password
              </label>

              <div className="input-wrapper">

                <FaLock />

                <input
                  id="password"
                  type={
                    showPassword
                      ? 'text'
                      : 'password'
                  }
                  name="password"
                  className={
                    errors.password ? 'error' : ''
                  }
                  value={credentials.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={loading}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password
                      ? 'password-error'
                      : undefined
                  }
                />

                <button
                  type="button"
                  className="toggle-password"
                  onClick={() =>
                    setShowPassword(prev => !prev)
                  }
                  aria-label={
                    showPassword
                      ? 'Hide password'
                      : 'Show password'
                  }
                  disabled={loading}
                >
                  {showPassword
                    ? <FaEyeSlash />
                    : <FaEye />
                  }
                </button>

              </div>

              {errors.password && (
                <span
                  id="password-error"
                  className="error-msg"
                  role="alert"
                >
                  {errors.password}
                </span>
              )}

            </div>

            {/* --- REMEMBER EMAIL & FORGOT PASSWORD --- */}
            <div className="actions">

              <label>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e =>
                    setRememberMe(e.target.checked)
                  }
                  disabled={loading}
                />

                <span>Remember email</span>
              </label>

              <Link to="/forgot-password">
                Forgot password?
              </Link>

            </div>

            {/* --- LOGIN BUTTON --- */}
            <button
              type="submit"
              className="btn-submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FaSpinner className="loading-spinner" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <FaArrowRight />
                </>
              )}
            </button>

          </form>

          {/* --- SECURITY FOOTER --- */}
          <div className="footer">

            <div className="security-note">
              <FaShieldAlt />

              <span>
                Secure access to your IMS account
              </span>
            </div>

          </div>

        </div>

        {/* --- MOBILE FOOTER --- */}
        <div className="mobile-footer">
          © {currentYear} IMS Pro. All rights reserved.
        </div>

      </div>

    </div>
  );
};

export default Login;