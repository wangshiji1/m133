const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PipeSection = sequelize.define('PipeSection', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '管段名称'
  },
  code: {
    type: DataTypes.STRING(50),
    unique: true,
    allowNull: false,
    comment: '管段编码'
  },
  areaId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: '所属片区ID'
  },
  diameter: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '管径(mm)'
  },
  length: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '管段长度(m)'
  },
  material: {
    type: DataTypes.STRING(50),
    comment: '管材'
  },
  path: {
    type: DataTypes.JSON,
    comment: '管段路径坐标'
  },
  startNodeId: {
    type: DataTypes.UUID,
    comment: '起始节点ID'
  },
  endNodeId: {
    type: DataTypes.UUID,
    comment: '终止节点ID'
  },
  status: {
    type: DataTypes.ENUM('normal', 'maintenance', 'fault'),
    defaultValue: 'normal',
    comment: '状态'
  }
}, {
  tableName: 'pipe_sections',
  timestamps: true
});

module.exports = PipeSection;
