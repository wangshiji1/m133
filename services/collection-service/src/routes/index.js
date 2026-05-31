const express = require('express');
const router = express.Router();

const dataController = require('../controllers/dataController');

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'Collection Service is running', timestamp: new Date().toISOString() });
});

router.post('/data', dataController.collectData);
router.post('/data/batch', dataController.collectBatchData);
router.get('/data/latest', dataController.getLatestData);
router.get('/data/history', dataController.getHistoryData);
router.get('/data/statistics', dataController.getStatistics);
router.get('/dashboard/realtime', dataController.getRealTimeDashboard);

module.exports = router;
