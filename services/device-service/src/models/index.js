const sequelize = require('../config/database');
const Area = require('./Area');
const PipeSection = require('./PipeSection');
const Device = require('./Device');
const Valve = require('./Valve');

Area.hasMany(PipeSection, { foreignKey: 'areaId' });
PipeSection.belongsTo(Area, { foreignKey: 'areaId' });

Area.hasMany(Device, { foreignKey: 'areaId' });
Device.belongsTo(Area, { foreignKey: 'areaId' });

PipeSection.hasMany(Device, { foreignKey: 'pipeSectionId' });
Device.belongsTo(PipeSection, { foreignKey: 'pipeSectionId' });

Device.hasOne(Valve, { foreignKey: 'deviceId' });
Valve.belongsTo(Device, { foreignKey: 'deviceId' });

Area.hasMany(Area, { as: 'children', foreignKey: 'parentId' });
Area.belongsTo(Area, { as: 'parent', foreignKey: 'parentId' });

module.exports = {
  sequelize,
  Area,
  PipeSection,
  Device,
  Valve
};
