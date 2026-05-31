const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Area = sequelize.define('Area', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '片区名称'
  },
  code: {
    type: DataTypes.STRING(50),
    unique: true,
    allowNull: false,
    comment: '片区编码'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '片区描述'
  },
  boundary: {
    type: DataTypes.JSON,
    comment: '片区边界坐标'
  },
  parentId: {
    type: DataTypes.UUID,
    allowNull: true,
    comment: '上级片区ID'
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive'),
    defaultValue: 'active',
    comment: '状态'
  }
}, {
  tableName: 'areas',
  timestamps: true
});

module.exports = Area;
