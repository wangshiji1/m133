const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AlertRule = sequelize.define('AlertRule', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '规则名称'
  },
  deviceType: {
    type: DataTypes.ENUM('pressure', 'flow', 'quality', 'level'),
    allowNull: false,
    comment: '设备类型'
  },
  alertType: {
    type: DataTypes.ENUM('pressure_low', 'pressure_high', 'flow_surge', 'flow_drop', 'quality_exceed', 'level_high', 'level_low', 'offline'),
    allowNull: false,
    comment: '告警类型'
  },
  level: {
    type: DataTypes.ENUM('info', 'warning', 'critical'),
    allowNull: false,
    defaultValue: 'warning',
    comment: '告警级别'
  },
  threshold: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '告警阈值'
  },
  comparison: {
    type: DataTypes.ENUM('gt', 'lt', 'gte', 'lte', 'eq', 'ne', 'between'),
    comment: '比较方式'
  },
  thresholdMin: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '最小阈值（用于between）'
  },
  thresholdMax: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '最大阈值（用于between）'
  },
  duration: {
    type: DataTypes.INTEGER,
    defaultValue: 60,
    comment: '持续时间（秒）'
  },
  deviceIds: {
    type: DataTypes.ARRAY(DataTypes.UUID),
    comment: '适用设备ID列表'
  },
  areaId: {
    type: DataTypes.UUID,
    comment: '适用片区ID'
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否启用'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '规则描述'
  },
  notificationChannels: {
    type: DataTypes.JSON,
    defaultValue: { email: [], webhook: true },
    comment: '通知方式'
  }
}, {
  tableName: 'alert_rules',
  timestamps: true,
  indexes: [
    { fields: ['deviceType'] },
    { fields: ['level'] },
    { fields: ['enabled'] }
  ]
});

module.exports = AlertRule;
