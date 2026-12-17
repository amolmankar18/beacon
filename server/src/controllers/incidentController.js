const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');
const { buildSummary } = require('../utils/postMortem');
const { ApiError } = require('../middleware/error');

const populate = (q) =>
  q.populate('service', 'name ackTimeoutSec').populate('assignedTo', 'name email');

const canAct = (user, incident) =>
  user.role === 'admin' || String(incident.assignedTo) === String(user._id);

exports.list = asyncHandler(async (req, res) => {
  const filter = {};
  const { status, severity, service } = req.query;
  if (['triggered', 'acknowledged', 'resolved'].includes(status)) filter.status = status;
  if (['P0', 'P1', 'P2', 'P3'].includes(severity)) filter.severity = severity;
  if (service) filter.service = service;

  const incidents = await populate(Incident.find(filter).sort('-triggeredAt').limit(100));
  res.json({ success: true, count: incidents.length, incidents });
});

exports.getOne = asyncHandler(async (req, res) => {
  const incident = await populate(Incident.findById(req.params.id)).populate(
    'timeline.by',
    'name'
  );
  if (!incident) throw new ApiError(404, 'Incident not found');
  res.json({ success: true, incident });
});

exports.acknowledge = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) throw new ApiError(404, 'Incident not found');
  if (!canAct(req.user, incident)) {
    throw new ApiError(403, 'Only the assigned engineer or an admin can acknowledge this incident');
  }

  const updated = await Incident.findOneAndUpdate(
    { _id: incident._id, status: 'triggered' },
    {
      $set: { status: 'acknowledged', acknowledgedAt: new Date() },
      $push: {
        timeline: {
          type: 'acknowledged',
          message: `Acknowledged by ${req.user.name}`,
          by: req.user._id,
        },
      },
    },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'Incident is not in the triggered state');

  res.json({ success: true, incident: await populate(Incident.findById(updated._id)) });
});

exports.resolve = asyncHandler(async (req, res) => {
  const incident = await populate(Incident.findById(req.params.id));
  if (!incident) throw new ApiError(404, 'Incident not found');
  if (!canAct(req.user, { assignedTo: incident.assignedTo?._id })) {
    throw new ApiError(403, 'Only the assigned engineer or an admin can resolve this incident');
  }

  const now = new Date();
  const updated = await Incident.findOneAndUpdate(
    { _id: incident._id, isOpen: true },
    {
      $set: {
        status: 'resolved',
        isOpen: false,
        resolvedAt: now,
        'postMortem.summary': buildSummary(incident, incident.service.name, now),
      },
      $push: {
        timeline: { type: 'resolved', message: `Resolved by ${req.user.name}`, by: req.user._id },
      },
    },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'Incident is already resolved');

  res.json({ success: true, incident: await populate(Incident.findById(updated._id)) });
});


exports.updatePostMortem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) throw new ApiError(404, 'Incident not found');
  if (incident.isOpen) {
    throw new ApiError(409, 'Post-mortem can only be edited after the incident is resolved');
  }
  if (!canAct(req.user, incident)) {
    throw new ApiError(403, 'Only the assigned engineer or an admin can edit the post-mortem');
  }

  const { summary, rootCause, actionItems } = req.body;
  if (summary !== undefined) incident.postMortem.summary = summary;
  if (rootCause !== undefined) incident.postMortem.rootCause = rootCause;
  if (actionItems !== undefined) incident.postMortem.actionItems = actionItems;
  await incident.save();

  res.json({ success: true, postMortem: incident.postMortem });
});