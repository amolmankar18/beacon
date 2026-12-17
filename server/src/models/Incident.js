const mongoose = require('mongoose');

const timelineSchema = new mongoose.Schema(
  {
    _id: false,
    type: {
      type: String,
      enum: ['triggered', 'alert', 'acknowledged', 'escalated', 'resolved'],
      required: true,
    },
    message: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  }
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    severity: { type: String, enum: ['P0', 'P1', 'P2', 'P3'], default: 'P2' },
    status: { type: String, enum: ['triggered', 'acknowledged', 'resolved'], default: 'triggered' },
    isOpen: { type: Boolean, default: true },
    fingerprint: { type: String, required: true },
    alertCount: { type: Number, default: 1 },
    currentLevel: { type: Number, default: 1 },
    exhausted: { type: Boolean, default: false },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    triggeredAt: { type: Date, default: Date.now },
    acknowledgedAt: Date,
    resolvedAt: Date,
    lastEscalatedAt: Date,
    timeline: [timelineSchema],
    postMortem: {
      summary: { type: String, default: '' },
      rootCause: { type: String, default: '' },
      actionItems: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

// Only one OPEN incident per fingerprint. Resolved incidents are ignored by this index.
incidentSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { isOpen: true } });
incidentSchema.index({ status: 1, triggeredAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
