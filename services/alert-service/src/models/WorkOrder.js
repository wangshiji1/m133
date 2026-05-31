const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const WorkOrder = sequelize.define('WorkOrder', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  orderNo: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    comment: '工单编号'
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '工单标题'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '工单描述'
  },
  type: {
    type: DataTypes.ENUM('repair', 'maintenance', 'inspection', 'emergency'),
    defaultValue: 'repair',
    comment: '工单类型'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'critical'),
    defaultValue: 'medium',
    comment: '优先级'
  },
  status: {
    type: DataTypes.ENUM('pending', 'assigned', 'in_progress', 'completed', 'closed', 'cancelled'),
    defaultValue: 'pending',
    comment: '工单状态'
  },
  alertId: {
    type: DataTypes.UUID,
    comment: '关联告警ID'
  },
  deviceId: {
    type: DataTypes.STRING(100),
    comment: '关联设备ID'
  },
  deviceCode: {
    type: DataTypes.STRING(100),
    comment: '设备编号'
  },
  areaId: {
    type: DataTypes.UUID,
    comment: '片区ID'
  },
  location: {
    type: DataTypes.STRING(500),
    comment: '位置描述'
  },
  assignee: {
    type: DataTypes.STRING(100),
    comment: '处理人'
  },
  assigneePhone: {
    type: DataTypes.STRING(20),
    comment: '处理人电话'
  },
  dueDate: {
    type: DataTypes.DATE,
    comment: '截止时间'
  },
  actualStartDate: {
    type: DataTypes.DATE,
    comment: '实际开始时间'
  },
  actualEndDate: {
    type: DataTypes.DATE,
    comment: '实际结束时间'
  },
  resolution: {
    type: DataTypes.TEXT,
    comment: '处理结果'
  },
  materialsUsed: {
    type: DataTypes.TEXT,
    comment: '使用材料'
  },
  laborHours: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '工时(小时)'
  },
  cost: {
    type: DataTypes.DECIMAL(12, 2),
    comment: '费用'
  },
  createdBy: {
    type: DataTypes.STRING(100),
    comment: '创建人'
  },
  closedBy: {
    type: DataTypes.STRING(100),
    comment: '关闭人'
  },
  closedAt: {
    type: DataTypes.DATE,
    comment: '关闭时间'
  }
}, {
  tableName: 'work_orders',
  timestamps: true
});

module.exports = WorkOrder;
