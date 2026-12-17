import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Badge from '../components/Badge';
import { fmtSec, fmtTime } from '../utils/format';

const Card = ({ label, value }) => (
  <div className="card"><div className="muted">{label}</div><div className="big">{value}</div></div>
);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const params = {};
      if (status) params.status = status;
      if (severity) params.severity = severity;
      const [s, i] = await Promise.all([api.get('/stats'), api.get('/incidents', { params })]);
      setStats(s.data);
      setIncidents(i.data.incidents);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  }, [status, severity]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <>
      <h1>Dashboard</h1>
      {error && <p className="error">{error}</p>}

      {stats && (
        <div className="cards">
          <Card label="Open incidents" value={stats.open.total} />
          <Card label="Unacknowledged" value={stats.open.triggered} />
          <Card label={`P0 (${stats.periodDays}d)`} value={stats.bySeverity.P0} />
          <Card label="MTTA" value={fmtSec(stats.mttaSec)} />
          <Card label="MTTR" value={fmtSec(stats.mttrSec)} />
          <Card label="Alerts suppressed" value={stats.totals.alertsSuppressed} />
        </div>
      )}

      <div className="filters">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="triggered">Triggered</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="">All severities</option>
          {['P0', 'P1', 'P2', 'P3'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Incident</th><th>Service</th><th>Severity</th><th>Status</th><th>Assigned</th><th>Alerts</th><th>Triggered</th></tr>
          </thead>
          <tbody>
            {incidents.length === 0 && (
              <tr><td colSpan="7" className="muted center">No incidents</td></tr>
            )}
            {incidents.map((inc) => (
              <tr key={inc._id}>
                <td><Link to={`/incidents/${inc._id}`}>{inc.title}</Link></td>
                <td>{inc.service?.name}</td>
                <td><Badge kind={inc.severity}>{inc.severity}</Badge></td>
                <td><Badge kind={inc.status}>{inc.status}</Badge></td>
                <td>{inc.assignedTo?.name || '—'}</td>
                <td>{inc.alertCount}</td>
                <td>{fmtTime(inc.triggeredAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}