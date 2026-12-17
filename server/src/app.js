const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Beacon API is running' });
});

app.use('/api/auth', require('./routes/authRoutes'));


module.exports = app;

app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/services', require('./routes/serviceRoutes'));

app.use('/api/alerts', require('./routes/alertRoutes'));
app.use('/api/incidents', require('./routes/incidentRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

app.use('/api/stats', require('./routes/statsRoutes'));

app.use(notFound);
app.use(errorHandler);