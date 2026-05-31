const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AlertRecord = sequelize.define('AlertRecord', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  ruleId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: '告警规则ID'
  },
  deviceId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: '设备ID'
  },
  deviceCode: {
    type: DataTypes.STRING(50),
    comment: '设备编号'
  },
  deviceType: {
    type: DataTypes.STRING(50),
    comment: '设备类型'
  },
  alertType: {
    type: DataTypes.STRING(50),
    comment: '告警类型'
  },
  level: {
    type: DataTypes.ENUM('info', 'warning', 'critical'),
    allowNull: false,
    comment: '告警级别'
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '告警标题'
  },
  message: {
    type: DataTypes.TEXT,
    comment: '告警详情'
  },
  currentValue: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '当前值'
  },
  threshold: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '阈值'
  },
  areaId: {
    type: DataTypes.UUID,
    comment: '片区ID'
  },
  pipeSectionId: {
    type: DataTypes.UUID,
    comment: '管段ID'
  },
  status: {
    type: DataTypes.ENUM('active', 'acknowledged', 'resolved', 'closed'),
    defaultValue: 'active',
    comment: '告警状态'
  },
  acknowledgedAt: {
    type: DataTypes.DATE,
    comment: '确认时间'
  },
  acknowledgedBy: {
    type: DataTypes.STRING(100),
    comment: '确认人'
  },
  resolvedAt: {
    type: DataTypes.DATE,
    comment: '解决时间'
  },
  resolvedBy: {
    type: DataTypes.STRING(100),
    comment: '解决人'
  },
  resolutionNote: {
    type: DataTypes.TEXT,
    comment: '解决说明'
  },
  firstTriggeredAt: {
    type: DataTypes.DATE,
    comment: '首次触发时间'
  },
  lastTriggeredAt: {
    type: DataTypes.DATE,
    comment: '最后触发时间'
  },
  triggerCount: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    comment: '触发次数'
  }
}, {
  tableName: 'alert_records',
  timestamps: true,
  indexes: [
    { fields: ['status'] },
    { fields: ['level'] },
    { fields: ['deviceId'] },
    { fields: ['createdAt'] }
  ]
});

module.exports = AlertRecord;
