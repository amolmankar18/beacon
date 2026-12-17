const crypto = require('crypto');

module.exports = (serviceId, title) =>
  crypto
    .createHash('sha1')
    .update(`${serviceId}:${title.trim().toLowerCase()}`)
    .digest('hex');
    