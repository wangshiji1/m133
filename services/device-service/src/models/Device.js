const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Device = sequelize.define('Device', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '设备名称'
  },
  code: {
    type: DataTypes.STRING(50),
    unique: true,
    allowNull: false,
    comment: '设备编号'
  },
  type: {
    type: DataTypes.ENUM('pressure', 'flow', 'quality', 'level', 'valve'),
    allowNull: false,
    comment: '设备类型: pressure-压力, flow-流量, quality-水质, level-液位, valve-阀门'
  },
  areaId: {
    type: DataTypes.UUID,
    comment: '所属片区ID'
  },
  pipeSectionId: {
    type: DataTypes.UUID,
    comment: '所属管段ID'
  },
  location: {
    type: DataTypes.JSON,
    comment: '安装位置坐标 {lat, lng}'
  },
  address: {
    type: DataTypes.STRING(200),
    comment: '安装地址'
  },
  manufacturer: {
    type: DataTypes.STRING(100),
    comment: '生产厂商'
  },
  model: {
    type: DataTypes.STRING(100),
    comment: '设备型号'
  },
  installDate: {
    type: DataTypes.DATE,
    comment: '安装日期'
  },
  lastMaintenanceDate: {
    type: DataTypes.DATE,
    comment: '上次维护日期'
  },
  status: {
    type: DataTypes.ENUM('online', 'offline', 'fault', 'maintenance'),
    defaultValue: 'offline',
    comment: '设备状态'
  },
  protocol: {
    type: DataTypes.STRING(50),
    comment: '通信协议'
  },
  ipAddress: {
    type: DataTypes.STRING(50),
    comment: 'IP地址'
  },
  port: {
    type: DataTypes.INTEGER,
    comment: '端口号'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '备注说明'
  }
}, {
  tableName: 'devices',
  timestamps: true,
  indexes: [
    { fields: ['type'] },
    { fields: ['status'] },
    { fields: ['areaId'] }
  ]
});

module.exports = Device;
