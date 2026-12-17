import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const load = () =>
      api
        .get('/notifications')
        .then((r) => setUnread(r.data.notifications.filter((n) => !n.read).length))
        .catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  return (
    <nav className="nav">
      <Link to="/" className="brand">Beacon</Link>
      <div className="links">
        <NavLink to="/" end>Dashboard</NavLink>
        <NavLink to="/services">Services</NavLink>
        <NavLink to="/notifications">
          Notifications{unread > 0 && <span className="count">{unread}</span>}
        </NavLink>
      </div>
      <div className="who">
        <span>{user.name} <small>({user.role})</small></span>
        <button
          className="btn ghost"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          Log out
        </button>
      </div>
    </nav>
  );
}