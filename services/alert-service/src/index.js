const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { sequelize } = require('./models');
const redisClient = require('./config/redis');
const routes = require('./routes');
const alertDetectionService = require('./services/alertDetectionService');
const leakDetectionService = require('./services/leakDetectionService');
const reportService = require('./services/reportService');

const app = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', routes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: '服务器内部错误' });
});

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connected successfully');
    
    await sequelize.sync({ alter: true });
    console.log('Database synchronized');
    
    await redisClient.connect().catch(err => console.log('Redis connect failed:', err.message));
    
    app.listen(PORT, () => {
      console.log(`Alert Service running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });

    alertDetectionService.start();
    leakDetectionService.start();
    reportService.start();
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

process.on('SIGTERM', () => {
  alertDetectionService.stop();
  leakDetectionService.stop();
  reportService.stop();
  process.exit(0);
});

module.exports = app;
