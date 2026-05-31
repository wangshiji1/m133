const leakDetectionService = require('../services/leakDetectionService');

exports.getLeakRiskList = async (req, res) => {
  try {
    const results = await leakDetectionService.analyzeAllAreas();
    res.json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAreaLeakRisk = async (req, res) => {
  try {
    const { areaId } = req.params;
    const { force } = req.query;
    
    if (force === 'true') {
      const { default: axios } = await import('axios');
      const areaRes = await axios.get(`${process.env.DEVICE_SERVICE_URL || 'http://localhost:3001'}/api/areas/${areaId}`);
      const area = areaRes.data?.data;
      
      if (!area) {
        return res.status(404).json({ success: false, message: '片区不存在' });
      }
      
      const result = await leakDetectionService.analyzeAreaLeakRisk(area.id, area.name);
      res.json({ success: true, data: result });
    } else {
      const result = await leakDetectionService.getAreaLeakRisk(areaId);
      res.json({ success: true, data: result });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.triggerAnalysis = async (req, res) => {
  try {
    const results = await leakDetectionService.analyzeAllAreas();
    
    const highRisk = results.filter(r => r.riskLevel === 'high' || r.riskLevel === 'critical');
    const mediumRisk = results.filter(r => r.riskLevel === 'medium');
    const lowRisk = results.filter(r => r.riskLevel === 'low');
    
    res.json({
      success: true,
      message: '泄漏风险分析完成',
      data: {
        total: results.length,
        highRisk: highRisk.length,
        mediumRisk: mediumRisk.length,
        lowRisk: lowRisk.length,
        noRisk: results.filter(r => r.riskLevel === 'none').length,
        results
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
