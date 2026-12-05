import React, { useEffect, useState } from 'react';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { Activity, ArrowRight, Eye, EyeOff, Link2, MousePointer2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { wakeBackend } from '../api/client';
import Brand from '../components/Brand';
import { useAuth } from '../context/AuthContext';

function useSlowRequestStatus(submitting: boolean): boolean {
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    if (!submitting) {
      setServerWaking(false);
      return;
    }

    const timer = window.setTimeout(() => setServerWaking(true), 4000);
    return () => window.clearTimeout(timer);
  }, [submitting]);

  return serverWaking;
}

function AuthShell({
  mode,
  title,
  description,
  children,
}: {
  mode: 'login' | 'signup';
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    wakeBackend();
  }, []);

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <aside className="auth-showcase">
          <Link className="showcase-brand" to="/">
            <Brand />
          </Link>
          <div className="showcase-copy">
            <span className="showcase-kicker"><Activity size={14} /> YOUR LINKS, IN ONE PLACE</span>
            <h2>Make every link<br />go further.</h2>
            <p>One simple space to share smarter links and see what happens next.</p>
          </div>
          <div className="showcase-dashboard" aria-hidden="true">
            <div className="showcase-chart-top">
              <span><i /> +24.5%</span>
              <span><MousePointer2 size={12} /> 50.2K</span>
            </div>
            <div className="showcase-charts">
              <div className="showcase-bars">
                <span style={{ height: '32%' }} />
                <span style={{ height: '55%' }} />
                <span style={{ height: '78%' }} />
                <span style={{ height: '94%' }} />
              </div>
              <div className="showcase-line">
                <svg viewBox="0 0 170 130" role="presentation">
                  <path d="M12 108 C38 88, 42 79, 67 68 S106 23, 132 28 S151 29, 160 19" />
                  <circle cx="12" cy="108" r="4" />
                  <circle cx="67" cy="68" r="4" />
                  <circle cx="132" cy="28" r="4" />
                  <circle cx="160" cy="19" r="4" />
                </svg>
              </div>
            </div>
            <div className="showcase-stat-row">
              <span><strong>99.9%</strong><small>Uptime</small></span>
              <span><strong>50K+</strong><small>Links shared</small></span>
              <span><strong>24/7</strong><small>Insights</small></span>
            </div>
          </div>
          <p className="showcase-caption">Built for links that make a difference.</p>
        </aside>

        <section className="auth-panel">
          <div className="auth-panel-heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <nav className="auth-tabs" aria-label="Account access">
            <Link className={mode === 'signup' ? 'auth-tab auth-tab-active' : 'auth-tab'} to="/signup">Sign up</Link>
            <Link className={mode === 'login' ? 'auth-tab auth-tab-active' : 'auth-tab'} to="/login">Sign in</Link>
          </nav>

          <GoogleSignInButton />
          <div className="auth-divider"><span>or</span></div>

          {children}
          <p className="auth-terms">
            By continuing, you agree to our <a href="mailto:support@snaplink.app?subject=Terms%20of%20Service">Terms</a> and{' '}
            <a href="mailto:support@snaplink.app?subject=Privacy%20Policy">Privacy Policy</a>.
          </p>
        </section>
      </div>
    </main>
  );
}

function GoogleSignInButton() {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const clientId = process.env.REACT_APP_GOOGLE_CLIENT_ID?.trim();
  const [notice, setNotice] = useState('');

  async function handleSuccess(response: CredentialResponse) {
    if (!response.credential) {
      setNotice('Google did not return a sign-in credential. Please try again.');
      return;
    }

    setNotice('');
    try {
      await googleLogin(response.credential);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setNotice(getErrorMessage(error, 'Google sign-in failed. Please try again.'));
    }
  }

  if (!clientId) {
    return (
      <>
        <button className="google-button" type="button" onClick={() => setNotice('Set REACT_APP_GOOGLE_CLIENT_ID in the frontend and the matching GOOGLE_CLIENT_ID in backend/.env, then restart both servers.')}>
          <GoogleMark />
          Continue with Google
        </button>
        {notice && <p className="google-notice" role="alert">{notice}</p>}
      </>
    );
  }

  return (
    <>
      <div className="google-oauth-button">
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={() => setNotice('Google sign-in was cancelled or could not start. Please try again.')}
          text="continue_with"
          theme="outline"
          shape="rectangular"
          size="large"
          logo_alignment="left"
          width="360"
        />
      </div>
      {notice && <p className="google-notice" role="alert">{notice}</p>}
    </>
  );
}

function GoogleMark() {
  return (
    <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const serverWaking = useSlowRequestStatus(submitting);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'We could not sign you in. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      mode="login"
      title="Welcome back"
      description="Sign in to pick up where you left off."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Email address</span>
          <span className="auth-input-wrap">
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </span>
        </label>
        <label className="field">
          <span>Password</span>
          <span className="auth-input-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        {error && <p className="form-alert" role="alert">{error}</p>}
        {serverWaking && <p className="form-status" role="status">Waking up server, please wait...</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
          {!submitting && <ArrowRight size={17} />}
        </button>
        <p className="auth-switch-copy">New to SnapLink? <Link to="/signup">Create an account</Link></p>
      </form>
    </AuthShell>
  );
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const serverWaking = useSlowRequestStatus(submitting);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup(`${firstName.trim()} ${lastName.trim()}`.trim(), email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'We could not create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      mode="signup"
      title="Get Started"
      description="Create an account to start making every link count."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="name-fields">
          <label className="field">
            <span>First name</span>
            <span className="auth-input-wrap">
              <input
                type="text"
                name="given-name"
                autoComplete="given-name"
                placeholder="First name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </span>
          </label>
          <label className="field">
            <span>Last name</span>
            <span className="auth-input-wrap">
              <input
                type="text"
                name="family-name"
                autoComplete="family-name"
                placeholder="Last name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </span>
          </label>
        </div>
        <label className="field">
          <span>Email address</span>
          <span className="auth-input-wrap">
            <input
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </span>
        </label>
        <label className="field">
          <span>Password <small>At least 8 characters</small></span>
          <span className="auth-input-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
            <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        {error && <p className="form-alert" role="alert">{error}</p>}
        {serverWaking && <p className="form-status" role="status">Waking up server, please wait...</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
          {!submitting && <ArrowRight size={17} />}
        </button>
        <p className="auth-switch-copy">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </AuthShell>
  );
}
