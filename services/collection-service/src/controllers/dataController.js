const { writeApi, queryApi, Point } = require('../config/influxdb');
const redisClient = require('../config/redis');
const Joi = require('joi');

const dataSchema = Joi.object({
  deviceCode: Joi.string().required(),
  deviceType: Joi.string().valid('pressure', 'flow', 'quality', 'level').required(),
  timestamp: Joi.date().optional(),
  value: Joi.number().required(),
  unit: Joi.string().optional(),
  areaId: Joi.string().optional(),
  pipeSectionId: Joi.string().optional()
});

const batchDataSchema = Joi.array().items(dataSchema).min(1);

exports.collectData = async (req, res) => {
  try {
    const { error, value } = dataSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const point = new Point(value.deviceType)
      .tag('deviceCode', value.deviceCode)
      .tag('deviceType', value.deviceType);
    
    if (value.areaId) point.tag('areaId', value.areaId);
    if (value.pipeSectionId) point.tag('pipeSectionId', value.pipeSectionId);
    
    point.floatField('value', value.value);
    
    if (value.unit) point.stringField('unit', value.unit);
    if (value.timestamp) point.timestamp(new Date(value.timestamp));

    writeApi.writePoint(point);
    await writeApi.flush();

    const cacheKey = `latest:${value.deviceType}:${value.deviceCode}`;
    await redisClient.setEx(cacheKey, 3600, JSON.stringify({
      value: value.value,
      timestamp: value.timestamp || new Date().toISOString(),
      unit: value.unit
    }));

    res.status(201).json({ 
      success: true, 
      message: '数据采集成功',
      data: value
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.collectBatchData = async (req, res) => {
  try {
    const { error, value } = batchDataSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const points = value.map(item => {
      const point = new Point(item.deviceType)
        .tag('deviceCode', item.deviceCode)
        .tag('deviceType', item.deviceType)
        .floatField('value', item.value);
      
      if (item.areaId) point.tag('areaId', item.areaId);
      if (item.pipeSectionId) point.tag('pipeSectionId', item.pipeSectionId);
      if (item.unit) point.stringField('unit', item.unit);
      if (item.timestamp) point.timestamp(new Date(item.timestamp));
      
      return point;
    });

    writeApi.writePoints(points);
    await writeApi.flush();

    for (const item of value) {
      const cacheKey = `latest:${item.deviceType}:${item.deviceCode}`;
      await redisClient.setEx(cacheKey, 3600, JSON.stringify({
        value: item.value,
        timestamp: item.timestamp || new Date().toISOString(),
        unit: item.unit
      }));
    }

    res.status(201).json({ 
      success: true, 
      message: `成功采集 ${value.length} 条数据`,
      count: value.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getLatestData = async (req, res) => {
  try {
    const { deviceType, deviceCode, areaId } = req.query;

    if (deviceType && deviceCode) {
      const cacheKey = `latest:${deviceType}:${deviceCode}`;
      const cachedData = await redisClient.get(cacheKey);
      
      if (cachedData) {
        return res.json({ 
          success: true, 
          data: JSON.parse(cachedData),
          source: 'cache'
        });
      }
    }

    let fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: -1h)
      |> filter(fn: (r) => r._field == "value")`;

    if (deviceType) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceType == "${deviceType}")`;
    }
    if (deviceCode) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceCode == "${deviceCode}")`;
    }
    if (areaId) {
      fluxQuery += ` |> filter(fn: (r) => r.areaId == "${areaId}")`;
    }

    fluxQuery += ` |> last()`;

    const result = await queryApi.collectRows(fluxQuery);
    
    res.json({ success: true, data: result, source: 'influxdb' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getHistoryData = async (req, res) => {
  try {
    const { deviceType, deviceCode, areaId, start, end, window = '5m' } = req.query;

    if (!start || !end) {
      return res.status(400).json({ success: false, message: 'start和end参数必填' });
    }

    let fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: ${start}, stop: ${end})
      |> filter(fn: (r) => r._field == "value")`;

    if (deviceType) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceType == "${deviceType}")`;
    }
    if (deviceCode) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceCode == "${deviceCode}")`;
    }
    if (areaId) {
      fluxQuery += ` |> filter(fn: (r) => r.areaId == "${areaId}")`;
    }

    fluxQuery += ` 
      |> aggregateWindow(every: ${window}, fn: mean, createEmpty: false)
      |> keep(columns: ["_time", "_value", "deviceCode", "deviceType"])
      |> sort(columns: ["_time"])
    `;

    const result = await queryApi.collectRows(fluxQuery);
    
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStatistics = async (req, res) => {
  try {
    const { deviceType, deviceCode, areaId, start = '-24h' } = req.query;

    let fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: ${start})
      |> filter(fn: (r) => r._field == "value")`;

    if (deviceType) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceType == "${deviceType}")`;
    }
    if (deviceCode) {
      fluxQuery += ` |> filter(fn: (r) => r.deviceCode == "${deviceCode}")`;
    }
    if (areaId) {
      fluxQuery += ` |> filter(fn: (r) => r.areaId == "${areaId}")`;
    }

    fluxQuery += `
      |> count()
      |> keep(columns: ["_value", "deviceCode"])
    `;

    const result = await queryApi.collectRows(fluxQuery);
    
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRealTimeDashboard = async (req, res) => {
  try {
    const deviceTypes = ['pressure', 'flow', 'quality', 'level'];
    const dashboardData = {};

    for (const type of deviceTypes) {
      const fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
        |> range(start: -5m)
        |> filter(fn: (r) => r._field == "value")
        |> filter(fn: (r) => r.deviceType == "${type}")
        |> group(columns: ["deviceCode"])
        |> last()
        |> keep(columns: ["_time", "_value", "deviceCode", "areaId", "pipeSectionId"])
      `;

      const result = await queryApi.collectRows(fluxQuery);
      dashboardData[type] = result;
    }

    res.json({ success: true, data: dashboardData });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
