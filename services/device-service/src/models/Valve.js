const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Valve = sequelize.define('Valve', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  deviceId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    comment: '关联设备ID'
  },
  valveType: {
    type: DataTypes.ENUM('gate', 'butterfly', 'ball', 'check'),
    comment: '阀门类型'
  },
  diameter: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '口径(mm)'
  },
  maxPressure: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '最大承压(MPa)'
  },
  currentState: {
    type: DataTypes.ENUM('open', 'closed', 'partial'),
    defaultValue: 'closed',
    comment: '当前状态'
  },
  openPercent: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    comment: '开度百分比'
  },
  isControllable: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否可远程控制'
  },
  communicationProtocol: {
    type: DataTypes.ENUM('modbus', 'mqtt', 'http', 'other'),
    comment: '通信协议'
  },
  responseTimeout: {
    type: DataTypes.INTEGER,
    defaultValue: 5000,
    comment: '响应超时(毫秒)'
  },
  maxRetries: {
    type: DataTypes.INTEGER,
    defaultValue: 3,
    comment: '最大重试次数'
  },
  operationStatus: {
    type: DataTypes.ENUM('idle', 'executing', 'success', 'failed'),
    defaultValue: 'idle',
    comment: '操作状态'
  },
  lastError: {
    type: DataTypes.TEXT,
    comment: '最后错误信息'
  },
  lastOperationTime: {
    type: DataTypes.DATE,
    comment: '最后操作时间'
  }
}, {
  tableName: 'valves',
  timestamps: true
});

module.exports = Valve;
