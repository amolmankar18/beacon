const fmt = (ms) => {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

exports.buildSummary = (incident, serviceName, resolvedAt) => {
  const total = resolvedAt - incident.triggeredAt;
  const ack = incident.acknowledgedAt
    ? `acknowledged after ${fmt(incident.acknowledgedAt - incident.triggeredAt)}`
    : 'never acknowledged before resolution';
  return (
    `${incident.severity} incident "${incident.title}" on ${serviceName}. ` +
    `Triggered at ${incident.triggeredAt.toISOString()}, ${ack}, ` +
    `resolved after ${fmt(total)}. ${incident.alertCount} alert(s) grouped into this incident. ` +
    `Escalated to level ${incident.currentLevel}.`
  );
};
