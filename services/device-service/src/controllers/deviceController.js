const { Device, Valve, Area, PipeSection } = require('../models');
const Joi = require('joi');
const redisClient = require('../config/redis');

const deviceSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  type: Joi.string().valid('pressure', 'flow', 'quality', 'level', 'valve').required(),
  areaId: Joi.string().uuid().allow(null),
  pipeSectionId: Joi.string().uuid().allow(null),
  location: Joi.object().allow(null),
  address: Joi.string().allow(''),
  manufacturer: Joi.string().allow(''),
  model: Joi.string().allow(''),
  installDate: Joi.date().allow(null),
  status: Joi.string().valid('online', 'offline', 'fault', 'maintenance').default('offline'),
  protocol: Joi.string().allow(''),
  ipAddress: Joi.string().allow(''),
  port: Joi.number().integer().allow(null),
  description: Joi.string().allow('')
});

exports.getAllDevices = async (req, res) => {
  try {
    const { type, status, areaId, pipeSectionId, page = 1, pageSize = 20 } = req.query;
    const where = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (areaId) where.areaId = areaId;
    if (pipeSectionId) where.pipeSectionId = pipeSectionId;

    const { count, rows } = await Device.findAndCountAll({
      where,
      include: [
        { model: Area, attributes: ['id', 'name'] },
        { model: PipeSection, attributes: ['id', 'name'] },
        { model: Valve }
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

exports.getDeviceById = async (req, res) => {
  try {
    const device = await Device.findByPk(req.params.id, {
      include: [
        { model: Area, attributes: ['id', 'name'] },
        { model: PipeSection, attributes: ['id', 'name'] },
        { model: Valve }
      ]
    });
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }
    res.json({ success: true, data: device });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createDevice = async (req, res) => {
  try {
    const { error, value } = deviceSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const existingDevice = await Device.findOne({ where: { code: value.code } });
    if (existingDevice) {
      return res.status(400).json({ success: false, message: '设备编号已存在' });
    }

    const device = await Device.create(value);
    res.status(201).json({ success: true, data: device });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateDevice = async (req, res) => {
  try {
    const { error, value } = deviceSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const device = await Device.findByPk(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }

    if (value.code !== device.code) {
      const existingDevice = await Device.findOne({ where: { code: value.code } });
      if (existingDevice) {
        return res.status(400).json({ success: false, message: '设备编号已存在' });
      }
    }

    await device.update(value);
    res.json({ success: true, data: device });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteDevice = async (req, res) => {
  try {
    const device = await Device.findByPk(req.params.id);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }

    await device.destroy();
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateDeviceStatus = async (req, res) => {
  try {
    const { deviceId, status } = req.body;
    const device = await Device.findByPk(deviceId);
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }

    await device.update({ status });
    await redisClient.set(`device:${deviceId}:status`, status, { EX: 3600 });

    res.json({ success: true, data: { id: deviceId, status } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDeviceStatistics = async (req, res) => {
  try {
    const statistics = await Device.findAll({
      attributes: ['type', 'status'],
      group: ['type', 'status']
    });

    const typeCount = await Device.count({
      attributes: ['type'],
      group: ['type']
    });

    const statusCount = await Device.count({
      attributes: ['status'],
      group: ['status']
    });

    const total = await Device.count();

    res.json({
      success: true,
      data: {
        total,
        byType: typeCount,
        byStatus: statusCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getOnlineDevices = async (req, res) => {
  try {
    const devices = await Device.findAll({
      where: { status: 'online' },
      attributes: ['id', 'code', 'name', 'type', 'areaId']
    });
    res.json({ success: true, data: devices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
