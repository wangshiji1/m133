const { PipeSection, Area, Device } = require('../models');
const Joi = require('joi');

const pipeSectionSchema = Joi.object({
  name: Joi.string().required(),
  code: Joi.string().required(),
  areaId: Joi.string().uuid().required(),
  diameter: Joi.number().allow(null),
  length: Joi.number().allow(null),
  material: Joi.string().allow(''),
  path: Joi.object().allow(null),
  startNodeId: Joi.string().uuid().allow(null),
  endNodeId: Joi.string().uuid().allow(null),
  status: Joi.string().valid('normal', 'maintenance', 'fault').default('normal')
});

exports.getAllPipeSections = async (req, res) => {
  try {
    const { areaId, status } = req.query;
    const where = {};
    if (areaId) where.areaId = areaId;
    if (status) where.status = status;

    const pipeSections = await PipeSection.findAll({
      where,
      include: [
        { model: Area, attributes: ['id', 'name'] },
        { model: Device, attributes: ['id', 'name', 'type', 'status'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: pipeSections });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPipeSectionById = async (req, res) => {
  try {
    const pipeSection = await PipeSection.findByPk(req.params.id, {
      include: [
        { model: Area, attributes: ['id', 'name'] },
        { model: Device }
      ]
    });
    if (!pipeSection) {
      return res.status(404).json({ success: false, message: '管段不存在' });
    }
    res.json({ success: true, data: pipeSection });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createPipeSection = async (req, res) => {
  try {
    const { error, value } = pipeSectionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const existingPipe = await PipeSection.findOne({ where: { code: value.code } });
    if (existingPipe) {
      return res.status(400).json({ success: false, message: '管段编码已存在' });
    }

    const pipeSection = await PipeSection.create(value);
    res.status(201).json({ success: true, data: pipeSection });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updatePipeSection = async (req, res) => {
  try {
    const { error, value } = pipeSectionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const pipeSection = await PipeSection.findByPk(req.params.id);
    if (!pipeSection) {
      return res.status(404).json({ success: false, message: '管段不存在' });
    }

    if (value.code !== pipeSection.code) {
      const existingPipe = await PipeSection.findOne({ where: { code: value.code } });
      if (existingPipe) {
        return res.status(400).json({ success: false, message: '管段编码已存在' });
      }
    }

    await pipeSection.update(value);
    res.json({ success: true, data: pipeSection });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deletePipeSection = async (req, res) => {
  try {
    const pipeSection = await PipeSection.findByPk(req.params.id);
    if (!pipeSection) {
      return res.status(404).json({ success: false, message: '管段不存在' });
    }

    const deviceCount = await Device.count({ where: { pipeSectionId: req.params.id } });
    if (deviceCount > 0) {
      return res.status(400).json({ success: false, message: '该管段下存在设备，无法删除' });
    }

    await pipeSection.destroy();
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTopology = async (req, res) => {
  try {
    const areas = await Area.findAll({
      include: [
        {
          model: PipeSection,
          include: [
            { model: Device, attributes: ['id', 'name', 'type', 'status', 'location'] }
          ]
        }
      ]
    });

    const nodes = [];
    const links = [];

    areas.forEach(area => {
      nodes.push({
        id: area.id,
        name: area.name,
        type: 'area',
        level: 1
      });

      area.PipeSections.forEach(pipe => {
        nodes.push({
          id: pipe.id,
          name: pipe.name,
          type: 'pipe',
          areaId: area.id,
          diameter: pipe.diameter,
          level: 2
        });

        links.push({
          source: area.id,
          target: pipe.id,
          type: 'contains'
        });

        pipe.Devices.forEach(device => {
          nodes.push({
            id: device.id,
            name: device.name,
            type: device.type,
            status: device.status,
            pipeId: pipe.id,
            location: device.location,
            level: 3
          });

          links.push({
            source: pipe.id,
            target: device.id,
            type: 'contains'
          });
        });
      });
    });

    res.json({ success: true, data: { nodes, links } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
