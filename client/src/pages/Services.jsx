import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Services() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', ackTimeoutSec: 60 });
  const [policy, setPolicy] = useState(['']);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, u] = await Promise.all([api.get('/services'), api.get('/users')]);
      setServices(s.data.services);
      setUsers(u.data.users);
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/services', {
        ...form,
        ackTimeoutSec: Number(form.ackTimeoutSec),
        escalationPolicy: policy.filter(Boolean),
      });
      setForm({ name: '', description: '', ackTimeoutSec: 60 });
      setPolicy(['']);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const remove = async (s) => {
    if (!window.confirm(`Delete service "${s.name}"?`)) return;
    setError('');
    try {
      await api.delete(`/services/${s._id}`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const setLevel = (i, value) => setPolicy(policy.map((p, idx) => (idx === i ? value : p)));

  return (
    <>
      <h1>Services</h1>
      {error && <p className="error">{error}</p>}

      {isAdmin && (
        <form className="panel" onSubmit={create}>
          <h2>New service</h2>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label>Ack timeout (seconds, 10–3600)
            <input type="number" min="10" max="3600" value={form.ackTimeoutSec} onChange={(e) => setForm({ ...form, ackTimeoutSec: e.target.value })} />
          </label>
          <div>
            <div className="muted">Escalation policy (in order)</div>
            {policy.map((p, i) => (
              <div className="row" key={i}>
                <span>L{i + 1}</span>
                <select value={p} onChange={(e) => setLevel(i, e.target.value)} required>
                  <option value="">Select engineer…</option>
                  {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
                </select>
                {i > 0 && (
                  <button type="button" className="btn ghost" onClick={() => setPolicy(policy.filter((_, idx) => idx !== i))}>Remove</button>
                )}
              </div>
            ))}
            <button type="button" className="btn ghost" onClick={() => setPolicy([...policy, ''])}>+ Add level</button>
          </div>
          <button className="btn">Create service</button>
        </form>
      )}

      <div className="table-wrap">
        <table>
          <thead><tr><th>Service</th><th>Escalation policy</th><th>Ack timeout</th>{isAdmin && <th />}</tr></thead>
          <tbody>
            {services.length === 0 && <tr><td colSpan="4" className="muted center">No services yet</td></tr>}
            {services.map((s) => (
              <tr key={s._id}>
                <td><strong>{s.name}</strong><div className="muted">{s.description}</div></td>
                <td>{s.escalationPolicy.map((p) => `L${p.level}: ${p.user?.name || 'unknown'}`).join('  →  ')}</td>
                <td>{s.ackTimeoutSec}s</td>
                {isAdmin && <td><button className="btn danger" onClick={() => remove(s)}>Delete</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}