const sequelize = require('../config/database');
const AlertRule = require('./AlertRule');
const AlertRecord = require('./AlertRecord');
const Report = require('./Report');
const WorkOrder = require('./WorkOrder');

AlertRule.hasMany(AlertRecord, { foreignKey: 'ruleId' });
AlertRecord.belongsTo(AlertRule, { foreignKey: 'ruleId' });

AlertRecord.hasOne(WorkOrder, { foreignKey: 'alertId' });
WorkOrder.belongsTo(AlertRecord, { foreignKey: 'alertId' });

module.exports = {
  sequelize,
  AlertRule,
  AlertRecord,
  Report,
  WorkOrder
};
