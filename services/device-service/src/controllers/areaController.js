const { Area, Device, PipeSection } = require('../models');
const Joi = require('joi');

const areaSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  description: Joi.string().allow(''),
  boundary: Joi.object().allow(null),
  parentId: Joi.string().uuid().allow(null),
  status: Joi.string().valid('active', 'inactive').default('active')
});

exports.getAllAreas = async (req, res) => {
  try {
    const { status, parentId } = req.query;
    const where = {};
    if (status) where.status = status;
    if (parentId) where.parentId = parentId;

    const areas = await Area.findAll({
      where,
      include: [
        { model: Area, as: 'children' },
        { model: Area, as: 'parent' }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: areas });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAreaById = async (req, res) => {
  try {
    const area = await Area.findByPk(req.params.id, {
      include: [
        { model: Area, as: 'children' },
        { model: Device },
        { model: PipeSection }
      ]
    });
    if (!area) {
      return res.status(404).json({ success: false, message: '片区不存在' });
    }
    res.json({ success: true, data: area });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createArea = async (req, res) => {
  try {
    const { error, value } = areaSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const existingArea = await Area.findOne({ where: { code: value.code } });
    if (existingArea) {
      return res.status(400).json({ success: false, message: '片区编码已存在' });
    }

    const area = await Area.create(value);
    res.status(201).json({ success: true, data: area });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateArea = async (req, res) => {
  try {
    const { error, value } = areaSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const area = await Area.findByPk(req.params.id);
    if (!area) {
      return res.status(404).json({ success: false, message: '片区不存在' });
    }

    if (value.code !== area.code) {
      const existingArea = await Area.findOne({ where: { code: value.code } });
      if (existingArea) {
        return res.status(400).json({ success: false, message: '片区编码已存在' });
      }
    }

    await area.update(value);
    res.json({ success: true, data: area });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteArea = async (req, res) => {
  try {
    const area = await Area.findByPk(req.params.id);
    if (!area) {
      return res.status(404).json({ success: false, message: '片区不存在' });
    }

    const deviceCount = await Device.count({ where: { areaId: req.params.id } });
    if (deviceCount > 0) {
      return res.status(400).json({ success: false, message: '该片区下存在设备，无法删除' });
    }

    const pipeCount = await PipeSection.count({ where: { areaId: req.params.id } });
    if (pipeCount > 0) {
      return res.status(400).json({ success: false, message: '该片区下存在管段，无法删除' });
    }

    await area.destroy();
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAreaStatistics = async (req, res) => {
  try {
    const areas = await Area.findAll({
      include: [
        { model: Device, attributes: ['id', 'status', 'type'] },
        { model: PipeSection, attributes: ['id', 'status'] }
      ]
    });

    const statistics = areas.map(area => ({
      id: area.id,
      name: area.name,
      code: area.code,
      deviceCount: area.Devices.length,
      onlineDeviceCount: area.Devices.filter(d => d.status === 'online').length,
      pipeSectionCount: area.PipeSections.length
    }));

    res.json({ success: true, data: statistics });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
