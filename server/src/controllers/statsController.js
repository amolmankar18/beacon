const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');

const toSec = (ms) => (ms == null ? null : Math.round(ms / 1000));

exports.getStats = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [openByStatus, bySeverity, timing] = await Promise.all([
    Incident.aggregate([
      { $match: { isOpen: true } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { triggeredAt: { $gte: since } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { triggeredAt: { $gte: since } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
          mtta: {
            $avg: {
              $cond: ['$acknowledgedAt', { $subtract: ['$acknowledgedAt', '$triggeredAt'] }, null],
            },
          },
          mttr: {
            $avg: {
              $cond: ['$resolvedAt', { $subtract: ['$resolvedAt', '$triggeredAt'] }, null],
            },
          },
          alertsSuppressed: { $sum: { $subtract: ['$alertCount', 1] } },
        },
      },
    ]),
  ]);

  const t = timing[0] || {};
  const open = { triggered: 0, acknowledged: 0 };
  openByStatus.forEach((r) => (open[r._id] = r.count));

  const severity = { P0: 0, P1: 0, P2: 0, P3: 0 };
  bySeverity.forEach((r) => (severity[r._id] = r.count));

  res.json({
    success: true,
    periodDays: days,
    open: { ...open, total: open.triggered + open.acknowledged },
    bySeverity: severity,
    totals: {
      incidents: t.total || 0,
      resolved: t.resolved || 0,
      alertsSuppressed: t.alertsSuppressed || 0,
    },
    mttaSec: toSec(t.mtta),
    mttrSec: toSec(t.mttr),
  });
});
