import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import { fmtTime } from '../utils/format';

function PostMortem({ incident, canEdit }) {
  const pm = incident.postMortem || {};
  const [summary, setSummary] = useState(pm.summary || '');
  const [rootCause, setRootCause] = useState(pm.rootCause || '');
  const [items, setItems] = useState((pm.actionItems || []).join('\n'));
  const [msg, setMsg] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.put(`/incidents/${incident._id}/postmortem`, {
        summary,
        rootCause,
        actionItems: items.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      setMsg('Saved');
    } catch (err) {
      setMsg(errMsg(err));
    }
  };

  return (
    <form className="panel" onSubmit={save}>
      <h2>Post-mortem</h2>
      <label>Summary<textarea rows="4" value={summary} onChange={(e) => setSummary(e.target.value)} disabled={!canEdit} /></label>
      <label>Root cause<textarea rows="3" value={rootCause} onChange={(e) => setRootCause(e.target.value)} disabled={!canEdit} /></label>
      <label>Action items (one per line)<textarea rows="3" value={items} onChange={(e) => setItems(e.target.value)} disabled={!canEdit} /></label>
      {canEdit && <button className="btn">Save post-mortem</button>}
      {msg && <p className={msg === 'Saved' ? 'ok' : 'error'}>{msg}</p>}
    </form>
  );
}

export default function IncidentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [inc, setInc] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/incidents/${id}`);
      setInc(data.incident);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const isOpen = inc?.isOpen;
  useEffect(() => {
    if (isOpen !== true) return; // stop polling once resolved
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [isOpen, load]);

  const act = async (action) => {
    setBusy(true);
    try {
      await api.patch(`/incidents/${id}/${action}`);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      await load();
      setBusy(false);
    }
  };

  if (!inc) return error ? <p className="error">{error}</p> : <p className="center">Loading…</p>;

  const canAct = user.role === 'admin' || inc.assignedTo?._id === user.id;

  return (
    <>
      <p><Link to="/">← Back</Link></p>
      <div className="head">
        <h1>{inc.title}</h1>
        <Badge kind={inc.severity}>{inc.severity}</Badge>{' '}
        <Badge kind={inc.status}>{inc.status}</Badge>
      </div>
      {error && <p className="error">{error}</p>}

      <div className="panel meta">
        <div><span className="muted">Service</span><br />{inc.service?.name}</div>
        <div><span className="muted">Assigned to</span><br />{inc.assignedTo?.name || '—'} (level {inc.currentLevel})</div>
        <div><span className="muted">Alerts grouped</span><br />{inc.alertCount}</div>
        <div><span className="muted">Triggered</span><br />{fmtTime(inc.triggeredAt)}</div>
        <div><span className="muted">Acknowledged</span><br />{fmtTime(inc.acknowledgedAt)}</div>
        <div><span className="muted">Resolved</span><br />{fmtTime(inc.resolvedAt)}</div>
      </div>

      {inc.isOpen && canAct && (
        <div className="actions">
          {inc.status === 'triggered' && (
            <button className="btn" disabled={busy} onClick={() => act('acknowledge')}>Acknowledge</button>
          )}
          <button className="btn danger" disabled={busy} onClick={() => act('resolve')}>Resolve</button>
        </div>
      )}
      {inc.isOpen && !canAct && (
        <p className="muted">Only the assigned engineer or an admin can act on this incident.</p>
      )}
      {inc.exhausted && inc.isOpen && (
        <p className="error">Escalation policy exhausted. Nobody has acknowledged this incident.</p>
      )}

      <div className="panel">
        <h2>Timeline</h2>
        <ul className="timeline">
          {inc.timeline.map((t, i) => (
            <li key={i}>
              <Badge kind={t.type}>{t.type}</Badge> {t.message}
              <span className="muted"> · {fmtTime(t.at)}</span>
            </li>
          ))}
        </ul>
      </div>

      {!inc.isOpen && <PostMortem incident={inc} canEdit={canAct} />}
    </>
  );
}