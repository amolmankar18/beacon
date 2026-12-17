import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { fmtTime } from '../utils/format';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setItems(data.notifications);
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  const markRead = async (n) => {
    if (n.read) return;
    try {
      await api.patch(`/notifications/${n._id}/read`);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <>
      <h1>Notifications</h1>
      <p className="muted">Simulated pages. In production these would be calls, WhatsApp or Slack messages.</p>
      {error && <p className="error">{error}</p>}
      <div className="panel">
        {items.length === 0 && <p className="muted">Nothing yet.</p>}
        {items.map((n) => (
          <div key={n._id} className={`note ${n.read ? 'read' : ''}`} onClick={() => markRead(n)}>
            <div>{n.message}</div>
            <div className="muted">
              {fmtTime(n.createdAt)}
              {n.incident && <> · <Link to={`/incidents/${n.incident._id}`}>View incident</Link></>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}