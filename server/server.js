require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const escalationJob = require('./src/jobs/escalation');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  escalationJob.start();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});