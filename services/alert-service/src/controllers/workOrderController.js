const { WorkOrder, AlertRecord, sequelize } = require('../models');
const redisClient = require('../config/redis');
const Joi = require('joi');

const workOrderSchema = Joi.object({
  title: Joi.string().max(200).required(),
  description: Joi.string().allow(''),
  type: Joi.string().valid('repair', 'maintenance', 'inspection', 'emergency').default('repair'),
  priority: Joi.string().valid('low', 'medium', 'high', 'critical').default('medium'),
  alertId: Joi.string().uuid().allow(null),
  deviceId: Joi.string().allow(null),
  deviceCode: Joi.string().allow(null),
  areaId: Joi.string().uuid().allow(null),
  location: Joi.string().max(500).allow(''),
  assignee: Joi.string().max(100).allow(''),
  assigneePhone: Joi.string().max(20).allow(''),
  dueDate: Joi.date().allow(null),
  createdBy: Joi.string().max(100)
});

function generateOrderNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `WO${dateStr}${random}`;
}

function getPriorityFromAlertLevel(level) {
  const mapping = {
    info: 'low',
    warning: 'medium',
    critical: 'high'
  };
  return mapping[level] || 'medium';
}

exports.getWorkOrderList = async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, priority, type, assignee } = req.query;
    const where = {};
    
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (type) where.type = type;
    if (assignee) where.assignee = assignee;

    const { count, rows } = await WorkOrder.findAndCountAll({
      where,
      offset: (page - 1) * pageSize,
      limit: parseInt(pageSize),
      order: [['createdAt', 'DESC']]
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

exports.getWorkOrderById = async (req, res) => {
  try {
    const workOrder = await WorkOrder.findByPk(req.params.id, {
      include: [AlertRecord]
    });
    
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    res.json({ success: true, data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createWorkOrder = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { error, value } = workOrderSchema.validate(req.body);
    if (error) {
      await t.rollback();
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const orderNo = generateOrderNo();
    const workOrder = await WorkOrder.create(
      { ...value, orderNo },
      { transaction: t }
    );

    await t.commit();

    await redisClient.publish('workorders', JSON.stringify({
      type: 'new_workorder',
      workOrder: workOrder.toJSON()
    }));

    res.status(201).json({ success: true, data: workOrder });
  } catch (error) {
    if (!t.finished) await t.rollback();
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateWorkOrder = async (req, res) => {
  try {
    const workOrder = await WorkOrder.findByPk(req.params.id);
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    const { error, value } = workOrderSchema.validate(req.body, { presence: 'optional' });
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    await workOrder.update(value);
    res.json({ success: true, data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.assignWorkOrder = async (req, res) => {
  try {
    const { assignee, assigneePhone, dueDate } = req.body;
    const workOrder = await WorkOrder.findByPk(req.params.id);
    
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    await workOrder.update({
      assignee,
      assigneePhone,
      dueDate,
      status: 'assigned'
    });

    res.json({ success: true, message: '工单已派发', data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.startWorkOrder = async (req, res) => {
  try {
    const workOrder = await WorkOrder.findByPk(req.params.id);
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    await workOrder.update({
      status: 'in_progress',
      actualStartDate: new Date()
    });

    res.json({ success: true, message: '工单已开始', data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.completeWorkOrder = async (req, res) => {
  try {
    const { resolution, materialsUsed, laborHours, cost } = req.body;
    const workOrder = await WorkOrder.findByPk(req.params.id);
    
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    await workOrder.update({
      resolution,
      materialsUsed,
      laborHours,
      cost,
      status: 'completed',
      actualEndDate: new Date()
    });

    res.json({ success: true, message: '工单已完成', data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.closeWorkOrder = async (req, res) => {
  try {
    const { closedBy } = req.body;
    const workOrder = await WorkOrder.findByPk(req.params.id);
    
    if (!workOrder) {
      return res.status(404).json({ success: false, message: '工单不存在' });
    }

    if (workOrder.status !== 'completed') {
      return res.status(400).json({ success: false, message: '工单尚未完成，无法关闭' });
    }

    await workOrder.update({
      closedBy,
      closedAt: new Date(),
      status: 'closed'
    });

    if (workOrder.alertId) {
      await AlertRecord.update(
        { status: 'resolved' },
        { where: { id: workOrder.alertId } }
      );
    }

    res.json({ success: true, message: '工单已关闭', data: workOrder });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getWorkOrderStatistics = async (req, res) => {
  try {
    const [statusStats] = await sequelize.query(`
      SELECT status, COUNT(*) as count
      FROM work_orders
      GROUP BY status
    `);

    const [priorityStats] = await sequelize.query(`
      SELECT priority, COUNT(*) as count
      FROM work_orders
      GROUP BY priority
    `);

    const [typeStats] = await sequelize.query(`
      SELECT type, COUNT(*) as count
      FROM work_orders
      GROUP BY type
    `);

    const [monthlyStats] = await sequelize.query(`
      SELECT 
        DATE_TRUNC('month', "createdAt") as month,
        COUNT(*) as count
      FROM work_orders
      WHERE "createdAt" >= NOW() - INTERVAL '6 months'
      GROUP BY DATE_TRUNC('month', "createdAt")
      ORDER BY month
    `);

    res.json({
      success: true,
      data: {
        statusStats,
        priorityStats,
        typeStats,
        monthlyStats
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createFromAlert = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { alertId, assignee, assigneePhone, dueDate, createdBy } = req.body;
    
    const alert = await AlertRecord.findByPk(alertId);
    if (!alert) {
      await t.rollback();
      return res.status(404).json({ success: false, message: '告警不存在' });
    }

    const existingOrder = await WorkOrder.findOne({
      where: { alertId, status: ['pending', 'assigned', 'in_progress'] }
    });
    
    if (existingOrder) {
      await t.rollback();
      return res.status(400).json({ success: false, message: '该告警已存在未完成的工单' });
    }

    const priority = getPriorityFromAlertLevel(alert.level);
    const type = alert.level === 'critical' ? 'emergency' : 'repair';

    const workOrder = await WorkOrder.create({
      orderNo: generateOrderNo(),
      title: `抢修工单 - ${alert.title}`,
      description: `告警来源: ${alert.message}\n告警级别: ${alert.level}\n设备: ${alert.deviceCode || 'N/A'}`,
      type,
      priority,
      alertId,
      deviceId: alert.deviceId,
      deviceCode: alert.deviceCode,
      areaId: alert.areaId,
      assignee,
      assigneePhone,
      dueDate,
      createdBy,
      status: 'pending'
    }, { transaction: t });

    await t.commit();

    await redisClient.publish('workorders', JSON.stringify({
      type: 'alert_workorder',
      workOrder: workOrder.toJSON(),
      alert: alert.toJSON()
    }));

    res.status(201).json({
      success: true,
      message: '工单已创建',
      data: workOrder
    });
  } catch (error) {
    if (!t.finished) await t.rollback();
    res.status(500).json({ success: false, message: error.message });
  }
};
