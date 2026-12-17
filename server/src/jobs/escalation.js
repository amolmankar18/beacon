const Incident = require('../models/Incident');
const Service = require('../models/Service');
const notify = require('../utils/notify');

const runOnce = async (now = Date.now()) => {
  const waiting = await Incident.find({ status: 'triggered', exhausted: false });

  for (const inc of waiting) {
    const service = await Service.findById(inc.service);
    if (!service) continue;

    const since = (inc.lastEscalatedAt || inc.triggeredAt).getTime();
    if (now - since < service.ackTimeoutSec * 1000) continue;

    // currentLevel is 1-based, so policy[currentLevel] is the NEXT level
    const next = service.escalationPolicy[inc.currentLevel];

    if (next) {
      const updated = await Incident.findOneAndUpdate(
        { _id: inc._id, status: 'triggered', currentLevel: inc.currentLevel },
        {
          $set: { currentLevel: next.level, assignedTo: next.user, lastEscalatedAt: new Date(now) },
          $push: {
            timeline: {
              type: 'escalated',
              message: `No acknowledgement, escalated to level ${next.level}`,
            },
          },
        },
        { new: true }
      );
      if (updated) {
        await notify(next.user, updated, `[${updated.severity}] Escalated: ${updated.title}`);
      }
    } else {
      await Incident.findOneAndUpdate(
        { _id: inc._id, status: 'triggered', exhausted: false },
        {
          $set: { exhausted: true },
          $push: {
            timeline: { type: 'escalated', message: 'Escalation policy exhausted, nobody acknowledged' },
          },
        }
      );
    }
  }
};

const start = (intervalMs = 10000) =>
  setInterval(() => {
    runOnce().catch((err) => console.error('Escalation job error:', err.message));
  }, intervalMs);

module.exports = { runOnce, start };
