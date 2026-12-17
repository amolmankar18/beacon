import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <form className="panel" onSubmit={onSubmit}>
        <h1>Beacon</h1>
        <p className="muted">{isRegister ? 'Create your account' : 'Sign in to manage incidents'}</p>
        {error && <p className="error">{error}</p>}
        {isRegister && (
          <label>Name<input name="name" value={form.name} onChange={onChange} required /></label>
        )}
        <label>Email<input name="email" type="email" value={form.email} onChange={onChange} required /></label>
        <label>Password<input name="password" type="password" minLength={6} value={form.password} onChange={onChange} required /></label>
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Register' : 'Log in'}</button>
        <p className="muted">
          {isRegister ? <>Have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/register">Register</Link></>}
        </p>
      </form>
    </div>
  );
}