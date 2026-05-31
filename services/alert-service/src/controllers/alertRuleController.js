const { AlertRule } = require('../models');
const Joi = require('joi');

const alertRuleSchema = Joi.object({
  name: Joi.string().required(),
  deviceType: Joi.string().valid('pressure', 'flow', 'quality', 'level').required(),
  alertType: Joi.string().valid('pressure_low', 'pressure_high', 'flow_surge', 'flow_drop', 'quality_exceed', 'level_high', 'level_low', 'offline').required(),
  level: Joi.string().valid('info', 'warning', 'critical').default('warning'),
  threshold: Joi.number().optional(),
  comparison: Joi.string().valid('gt', 'lt', 'gte', 'lte', 'eq', 'ne', 'between').optional(),
  thresholdMin: Joi.number().optional(),
  thresholdMax: Joi.number().optional(),
  duration: Joi.number().integer().default(60),
  deviceIds: Joi.array().items(Joi.string().uuid()).optional(),
  areaId: Joi.string().uuid().optional(),
  enabled: Joi.boolean().default(true),
  description: Joi.string().allow(''),
  notificationChannels: Joi.object().optional()
});

exports.getAllRules = async (req, res) => {
  try {
    const { deviceType, level, enabled } = req.query;
    const where = {};
    if (deviceType) where.deviceType = deviceType;
    if (level) where.level = level;
    if (enabled !== undefined) where.enabled = enabled === 'true';

    const rules = await AlertRule.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: rules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRuleById = async (req, res) => {
  try {
    const rule = await AlertRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: '告警规则不存在' });
    }
    res.json({ success: true, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createRule = async (req, res) => {
  try {
    const { error, value } = alertRuleSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const rule = await AlertRule.create(value);
    res.status(201).json({ success: true, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateRule = async (req, res) => {
  try {
    const { error, value } = alertRuleSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const rule = await AlertRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: '告警规则不存在' });
    }

    await rule.update(value);
    res.json({ success: true, data: rule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteRule = async (req, res) => {
  try {
    const rule = await AlertRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: '告警规则不存在' });
    }

    await rule.destroy();
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.toggleRule = async (req, res) => {
  try {
    const { enabled } = req.body;
    const rule = await AlertRule.findByPk(req.params.id);
    
    if (!rule) {
      return res.status(404).json({ success: false, message: '告警规则不存在' });
    }

    await rule.update({ enabled });
    res.json({ success: true, data: { id: rule.id, enabled } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.initializeDefaultRules = async (req, res) => {
  try {
    const defaultRules = [
      {
        name: '压力过高告警',
        deviceType: 'pressure',
        alertType: 'pressure_high',
        level: 'warning',
        threshold: 0.6,
        comparison: 'gt',
        duration: 60,
        description: '管网压力超过0.6MPa持续60秒触发告警'
      },
      {
        name: '压力过低告警',
        deviceType: 'pressure',
        alertType: 'pressure_low',
        level: 'warning',
        threshold: 0.14,
        comparison: 'lt',
        duration: 60,
        description: '管网压力低于0.14MPa持续60秒触发告警'
      },
      {
        name: '流量突变告警',
        deviceType: 'flow',
        alertType: 'flow_surge',
        level: 'critical',
        threshold: 50,
        comparison: 'gt',
        duration: 30,
        description: '流量突变超过50%持续30秒触发告警'
      },
      {
        name: '水质超标告警',
        deviceType: 'quality',
        alertType: 'quality_exceed',
        level: 'critical',
        threshold: 1.0,
        comparison: 'gt',
        duration: 120,
        description: '水质指标超标持续120秒触发告警'
      },
      {
        name: '液位过高告警',
        deviceType: 'level',
        alertType: 'level_high',
        level: 'warning',
        threshold: 80,
        comparison: 'gt',
        duration: 60,
        description: '液位超过80%持续60秒触发告警'
      },
      {
        name: '液位过低告警',
        deviceType: 'level',
        alertType: 'level_low',
        level: 'warning',
        threshold: 20,
        comparison: 'lt',
        duration: 60,
        description: '液位低于20%持续60秒触发告警'
      }
    ];

    const createdRules = [];
    for (const ruleData of defaultRules) {
      const [rule, created] = await AlertRule.findOrCreate({
        where: { name: ruleData.name },
        defaults: ruleData
      });
      if (created) createdRules.push(rule);
    }

    res.json({ 
      success: true, 
      message: `成功初始化 ${createdRules.length} 条默认规则`,
      data: createdRules
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
