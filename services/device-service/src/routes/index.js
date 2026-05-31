const express = require('express');
const router = express.Router();

const areaController = require('../controllers/areaController');
const deviceController = require('../controllers/deviceController');
const pipeSectionController = require('../controllers/pipeSectionController');
const valveController = require('../controllers/valveController');

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'Device Service is running', timestamp: new Date().toISOString() });
});

router.get('/areas', areaController.getAllAreas);
router.get('/areas/:id', areaController.getAreaById);
router.post('/areas', areaController.createArea);
router.put('/areas/:id', areaController.updateArea);
router.delete('/areas/:id', areaController.deleteArea);
router.get('/areas/statistics/data', areaController.getAreaStatistics);

router.get('/devices', deviceController.getAllDevices);
router.get('/devices/online', deviceController.getOnlineDevices);
router.get('/devices/statistics/data', deviceController.getDeviceStatistics);
router.get('/devices/:id', deviceController.getDeviceById);
router.post('/devices', deviceController.createDevice);
router.put('/devices/:id', deviceController.updateDevice);
router.delete('/devices/:id', deviceController.deleteDevice);
router.post('/devices/status/update', deviceController.updateDeviceStatus);

router.get('/pipe-sections', pipeSectionController.getAllPipeSections);
router.get('/pipe-sections/topology/data', pipeSectionController.getTopology);
router.get('/pipe-sections/:id', pipeSectionController.getPipeSectionById);
router.post('/pipe-sections', pipeSectionController.createPipeSection);
router.put('/pipe-sections/:id', pipeSectionController.updatePipeSection);
router.delete('/pipe-sections/:id', pipeSectionController.deletePipeSection);

router.get('/valves', valveController.getAllValves);
router.get('/valves/:id', valveController.getValveById);
router.get('/valves/:id/status', valveController.getValveStatus);
router.post('/valves', valveController.createValve);
router.put('/valves/:id', valveController.updateValve);
router.delete('/valves/:id', valveController.deleteValve);
router.post('/valves/control', valveController.controlValve);

module.exports = router;
