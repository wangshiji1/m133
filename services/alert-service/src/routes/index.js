const express = require('express');
const router = express.Router();

const alertRuleController = require('../controllers/alertRuleController');
const alertRecordController = require('../controllers/alertRecordController');
const leakDetectionController = require('../controllers/leakDetectionController');
const reportController = require('../controllers/reportController');
const workOrderController = require('../controllers/workOrderController');

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'Alert Service is running', timestamp: new Date().toISOString() });
});

router.get('/rules', alertRuleController.getAllRules);
router.get('/rules/:id', alertRuleController.getRuleById);
router.post('/rules', alertRuleController.createRule);
router.put('/rules/:id', alertRuleController.updateRule);
router.delete('/rules/:id', alertRuleController.deleteRule);
router.post('/rules/:id/toggle', alertRuleController.toggleRule);
router.post('/rules/init/defaults', alertRuleController.initializeDefaultRules);

router.get('/records', alertRecordController.getAllAlerts);
router.get('/records/active', alertRecordController.getActiveAlerts);
router.get('/records/statistics/data', alertRecordController.getAlertStatistics);
router.get('/records/:id', alertRecordController.getAlertById);
router.post('/records/:id/acknowledge', alertRecordController.acknowledgeAlert);
router.post('/records/:id/resolve', alertRecordController.resolveAlert);
router.post('/records/:id/close', alertRecordController.closeAlert);

router.get('/leak/risk', leakDetectionController.getLeakRiskList);
router.get('/leak/risk/:areaId', leakDetectionController.getAreaLeakRisk);
router.post('/leak/analyze', leakDetectionController.triggerAnalysis);

router.get('/reports', reportController.getReportList);
router.get('/reports/:id', reportController.getReportById);
router.post('/reports/generate', reportController.generateReport);
router.get('/reports/:id/download', reportController.downloadReport);
router.post('/reports/schedule/daily', reportController.scheduleDailyReport);
router.post('/reports/schedule/monthly', reportController.scheduleMonthlyReport);

router.get('/workorders', workOrderController.getWorkOrderList);
router.get('/workorders/:id', workOrderController.getWorkOrderById);
router.post('/workorders', workOrderController.createWorkOrder);
router.put('/workorders/:id', workOrderController.updateWorkOrder);
router.post('/workorders/:id/assign', workOrderController.assignWorkOrder);
router.post('/workorders/:id/start', workOrderController.startWorkOrder);
router.post('/workorders/:id/complete', workOrderController.completeWorkOrder);
router.post('/workorders/:id/close', workOrderController.closeWorkOrder);
router.get('/workorders/statistics/data', workOrderController.getWorkOrderStatistics);
router.post('/workorders/from-alert', workOrderController.createFromAlert);

module.exports = router;
