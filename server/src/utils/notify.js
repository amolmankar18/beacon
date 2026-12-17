const Notification = require('../models/Notification');

module.exports = (userId, incident, message) =>
  Notification.create({ user: userId, incident: incident._id, message });
