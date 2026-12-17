const { ApiError } = require('./error');

module.exports = (req, res, next) => {
  const key = req.headers['x-api-key'];
  if (!key || key !== process.env.ALERT_API_KEY) {
    return next(new ApiError(401, 'Invalid or missing API key'));
  }
  next();
};
