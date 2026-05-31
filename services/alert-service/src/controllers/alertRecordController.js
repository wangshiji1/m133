const { AlertRecord, AlertRule } = require('../models');
const { Op } = require('sequelize');

exports.getAllAlerts = async (req, res) => {
  try {
    const { status, level, deviceId, areaId, startTime, endTime, page = 1, pageSize = 20 } = req.query;
    const where = {};
    
    if (status) where.status = status;
    if (level) where.level = level;
    if (deviceId) where.deviceId = deviceId;
    if (areaId) where.areaId = areaId;
    
    if (startTime || endTime) {
      where.createdAt = {};
      if (startTime) where.createdAt[Op.gte] = new Date(startTime);
      if (endTime) where.createdAt[Op.lte] = new Date(endTime);
    }

    const { count, rows } = await AlertRecord.findAndCountAll({
      where,
      include: [
        { model: AlertRule, attributes: ['id', 'name', 'alertType'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize)
    });

    res.json({
      success: true,
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAlertById = async (req, res) => {
  try {
    const alert = await AlertRecord.findByPk(req.params.id, {
      include: [AlertRule]
    });
    if (!alert) {
      return res.status(404).json({ success: false, message: '告警记录不存在' });
    }
    res.json({ success: true, data: alert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.acknowledgeAlert = async (req, res) => {
  try {
    const { acknowledgedBy, note } = req.body;
    const alert = await AlertRecord.findByPk(req.params.id);
    
    if (!alert) {
      return res.status(404).json({ success: false, message: '告警记录不存在' });
    }

    await alert.update({
      status: 'acknowledged',
      acknowledgedAt: new Date(),
      acknowledgedBy: acknowledgedBy || 'system'
    });

    res.json({ success: true, message: '告警已确认', data: alert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resolveAlert = async (req, res) => {
  try {
    const { resolvedBy, resolutionNote } = req.body;
    const alert = await AlertRecord.findByPk(req.params.id);
    
    if (!alert) {
      return res.status(404).json({ success: false, message: '告警记录不存在' });
    }

    await alert.update({
      status: 'resolved',
      resolvedAt: new Date(),
      resolvedBy: resolvedBy || 'system',
      resolutionNote
    });

    res.json({ success: true, message: '告警已解决', data: alert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.closeAlert = async (req, res) => {
  try {
    const alert = await AlertRecord.findByPk(req.params.id);
    
    if (!alert) {
      return res.status(404).json({ success: false, message: '告警记录不存在' });
    }

    await alert.update({ status: 'closed' });

    res.json({ success: true, message: '告警已关闭', data: alert });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAlertStatistics = async (req, res) => {
  try {
    const { startTime, endTime } = req.query;
    const where = {};
    
    if (startTime || endTime) {
      where.createdAt = {};
      if (startTime) where.createdAt[Op.gte] = new Date(startTime);
      if (endTime) where.createdAt[Op.lte] = new Date(endTime);
    }

    const total = await AlertRecord.count({ where });
    const active = await AlertRecord.count({ where: { ...where, status: 'active' } });
    const acknowledged = await AlertRecord.count({ where: { ...where, status: 'acknowledged' } });
    const resolved = await AlertRecord.count({ where: { ...where, status: 'resolved' } });

    const byLevel = await AlertRecord.count({
      where,
      attributes: ['level'],
      group: ['level']
    });

    const byType = await AlertRecord.count({
      where,
      attributes: ['alertType'],
      group: ['alertType']
    });

    res.json({
      success: true,
      data: {
        total,
        byStatus: { active, acknowledged, resolved, closed: total - active - acknowledged - resolved },
        byLevel,
        byType
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getActiveAlerts = async (req, res) => {
  try {
    const { level, areaId } = req.query;
    const where = { status: 'active' };
    if (level) where.level = level;
    if (areaId) where.areaId = areaId;

    const alerts = await AlertRecord.findAll({
      where,
      include: [
        { model: AlertRule, attributes: ['id', 'name'] }
      ],
      order: [['level', 'DESC'], ['createdAt', 'DESC']]
    });

    res.json({ success: true, data: alerts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
