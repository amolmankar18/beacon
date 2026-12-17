const Incident = require('../models/Incident');
const Service = require('../models/Service');
const asyncHandler = require('../utils/asyncHandler');
const makeFingerprint = require('../utils/fingerprint');
const notify = require('../utils/notify');
const { ApiError } = require('../middleware/error');

exports.receive = asyncHandler(async (req, res) => {
  const { service: serviceName, title, severity = 'P2', message = '' } = req.body;

  const service = await Service.findOne({ name: serviceName });
  if (!service) throw new ApiError(404, `Unknown service: ${serviceName}`);

  const fingerprint = makeFingerprint(service._id, title);

  // Atomic: if an open incident exists, bump its counter in one step
  const dedupe = () =>
    Incident.findOneAndUpdate(
      { fingerprint, isOpen: true },
      {
        $inc: { alertCount: 1 },
        $push: {
          timeline: {
            type: 'alert',
            message: `Duplicate alert suppressed${message ? `: ${message}` : ''}`,
          },
        },
      },
      { new: true }
    );

  let existing = await dedupe();
  if (existing) {
    return res.status(200).json({ success: true, deduplicated: true, incident: existing });
  }

  const first = service.escalationPolicy[0];
  let incident;
  try {
    incident = await Incident.create({
      title,
      service: service._id,
      severity,
      fingerprint,
      currentLevel: first.level,
      assignedTo: first.user,
      timeline: [
        { type: 'triggered', message: message || `Alert received: ${title}` },
        { type: 'escalated', message: `Paged level ${first.level} on-call` },
      ],
    });
  } catch (err) {
    // Another identical alert won the race and created the incident first
    if (err.code === 11000) {
      existing = await dedupe();
      if (existing) {
        return res.status(200).json({ success: true, deduplicated: true, incident: existing });
      }
    }
    throw err;
  }

  await notify(first.user, incident, `[${severity}] ${title} on ${service.name}`);
  res.status(201).json({ success: true, deduplicated: false, incident });
});
