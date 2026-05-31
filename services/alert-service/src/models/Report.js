const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Report = sequelize.define('Report', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  reportType: {
    type: DataTypes.ENUM('daily', 'monthly', 'custom'),
    allowNull: false,
    comment: '报表类型'
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '报表标题'
  },
  periodStart: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '统计开始时间'
  },
  periodEnd: {
    type: DataTypes.DATE,
    allowNull: false,
    comment: '统计结束时间'
  },
  areaId: {
    type: DataTypes.UUID,
    comment: '片区ID'
  },
  status: {
    type: DataTypes.ENUM('pending', 'generating', 'completed', 'failed'),
    defaultValue: 'pending',
    comment: '生成状态'
  },
  format: {
    type: DataTypes.ENUM('json', 'csv', 'pdf'),
    defaultValue: 'json',
    comment: '报表格式'
  },
  data: {
    type: DataTypes.TEXT,
    comment: '报表数据(JSON)'
  },
  filePath: {
    type: DataTypes.STRING(500),
    comment: '文件路径'
  },
  fileSize: {
    type: DataTypes.INTEGER,
    comment: '文件大小(字节)'
  },
  generatedBy: {
    type: DataTypes.STRING(100),
    comment: '生成人'
  },
  generatedAt: {
    type: DataTypes.DATE,
    comment: '生成时间'
  }
}, {
  tableName: 'reports',
  timestamps: true
});

module.exports = Report;
