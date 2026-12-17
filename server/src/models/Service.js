const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
      maxlength: 60,
    },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    ackTimeoutSec: {
      type: Number,
      default: 60,
      min: [10, 'Ack timeout must be at least 10 seconds'],
      max: [3600, 'Ack timeout cannot exceed 3600 seconds'],
    },
    escalationPolicy: {
      type: [
        {
          _id: false,
          level: { type: Number, required: true },
          user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        },
      ],
      validate: [(v) => v.length >= 1, 'At least one on-call engineer is required'],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);