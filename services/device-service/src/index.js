const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { sequelize } = require('./models');
const redisClient = require('./config/redis');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3001;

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
    
    await sequelize.sync({ alter: false });
    console.log('Database synchronized');
    
    await redisClient.connect().catch(err => console.log('Redis connect failed, continuing without Redis:', err.message));
    
    app.listen(PORT, () => {
      console.log(`Device Service running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
