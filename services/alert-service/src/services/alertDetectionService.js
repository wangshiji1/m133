const { AlertRule, AlertRecord } = require('../models');
const { queryApi } = require('../config/influxdb');
const redisClient = require('../config/redis');
require('dotenv').config();

class AlertDetectionService {
  constructor() {
    this.isRunning = false;
    this.checkInterval = parseInt(process.env.ALERT_CHECK_INTERVAL) || 30000;
    this.intervalId = null;
    this.deviceDataWindow = new Map();
    this.maxWindowSize = 10;
    this.fluctuationThreshold = 0.15;
  }

  compareValue(value, comparison, threshold, thresholdMin, thresholdMax) {
    const v = parseFloat(value);
    const t = parseFloat(threshold);
    const tMin = parseFloat(thresholdMin);
    const tMax = parseFloat(thresholdMax);

    switch (comparison) {
      case 'gt': return v > t;
      case 'lt': return v < t;
      case 'gte': return v >= t;
      case 'lte': return v <= t;
      case 'eq': return v === t;
      case 'ne': return v !== t;
      case 'between': return v >= tMin && v <= tMax;
      default: return false;
    }
  }

  async getDeviceDataHistory(deviceType, minutes = 5) {
    const fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: -${minutes}m)
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.deviceType == "${deviceType}")
      |> keep(columns: ["_time", "_value", "deviceCode", "deviceType", "areaId", "pipeSectionId"])
      |> sort(columns: ["_time"])
    `;

    try {
      return await queryApi.collectRows(fluxQuery);
    } catch (error) {
      console.error('Error querying InfluxDB:', error.message);
      return [];
    }
  }

  addToWindow(deviceCode, value) {
    if (!this.deviceDataWindow.has(deviceCode)) {
      this.deviceDataWindow.set(deviceCode, []);
    }
    const window = this.deviceDataWindow.get(deviceCode);
    window.push({ value, time: Date.now() });
    if (window.length > this.maxWindowSize) {
      window.shift();
    }
  }

  isFluctuation(deviceCode, currentValue) {
    const window = this.deviceDataWindow.get(deviceCode);
    if (!window || window.length < 3) {
      this.addToWindow(deviceCode, currentValue);
      return false;
    }

    const values = window.map(w => w.value);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const max = Math.max(...values);
    const min = Math.min(...values);
    const range = max - min;

    if (avg === 0) {
      this.addToWindow(deviceCode, currentValue);
      return range > this.fluctuationThreshold;
    }

    const isFluctuating = (range / avg) > this.fluctuationThreshold;
    this.addToWindow(deviceCode, currentValue);
    return isFluctuating;
  }

  getStableValue(deviceCode) {
    const window = this.deviceDataWindow.get(deviceCode);
    if (!window || window.length === 0) return null;
    
    const values = window.map(w => w.value);
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    
    if (sorted.length % 2 === 0) {
      return (sorted[mid - 1] + sorted[mid]) / 2;
    }
    return sorted[mid];
  }

  validateTrigger(rule, deviceCode, currentValue) {
    const duration = rule.duration || 60;
    const requiredChecks = Math.ceil(duration / (this.checkInterval / 1000));
    
    const window = this.deviceDataWindow.get(deviceCode);
    if (!window || window.length < Math.min(requiredChecks, 3)) {
      return false;
    }

    const recentValues = window.slice(-Math.min(requiredChecks, window.length));
    const validCount = recentValues.filter(d => 
      this.compareValue(
        d.value,
        rule.comparison,
        rule.threshold,
        rule.thresholdMin,
        rule.thresholdMax
      )
    ).length;

    const validRatio = validCount / recentValues.length;
    return validRatio >= 0.7;
  }

  async checkRule(rule, deviceData) {
    const triggeredDevices = [];

    for (const data of deviceData) {
      if (rule.deviceIds && rule.deviceIds.length > 0) {
        if (!rule.deviceIds.includes(data.deviceCode)) continue;
      }

      if (rule.areaId && data.areaId !== rule.areaId) continue;

      if (this.isFluctuation(data.deviceCode, data._value)) {
        continue;
      }

      const isTriggered = this.compareValue(
        data._value,
        rule.comparison,
        rule.threshold,
        rule.thresholdMin,
        rule.thresholdMax
      );

      if (isTriggered) {
        const isValid = this.validateTrigger(rule, data.deviceCode, data._value);
        if (isValid) {
          triggeredDevices.push({
            ...data,
            stableValue: this.getStableValue(data.deviceCode)
          });
        }
      }
    }

    return triggeredDevices;
  }

  async createAlertRecord(rule, deviceData) {
    const now = new Date();
    
    const existingAlert = await AlertRecord.findOne({
      where: {
        ruleId: rule.id,
        deviceCode: deviceData.deviceCode,
        status: 'active'
      }
    });

    if (existingAlert) {
      await existingAlert.update({
        lastTriggeredAt: now,
        triggerCount: existingAlert.triggerCount + 1
      });
      return existingAlert;
    }

    const title = `${rule.name} - ${deviceData.deviceCode}`;
    const message = `设备 ${deviceData.deviceCode} 触发告警规则 "${rule.name}"。当前值: ${deviceData._value}, 阈值: ${rule.threshold}`;

    const alert = await AlertRecord.create({
      ruleId: rule.id,
      deviceId: deviceData.deviceCode,
      deviceCode: deviceData.deviceCode,
      deviceType: deviceData.deviceType,
      alertType: rule.alertType,
      level: rule.level,
      title,
      message,
      currentValue: deviceData._value,
      threshold: rule.threshold,
      areaId: deviceData.areaId,
      pipeSectionId: deviceData.pipeSectionId,
      status: 'active',
      firstTriggeredAt: now,
      lastTriggeredAt: now
    });

    await redisClient.publish('alerts', JSON.stringify({
      type: 'new_alert',
      alert: alert.toJSON()
    }));

    return alert;
  }

  getLatestDeviceData(deviceDataList) {
    const latestMap = new Map();
    for (const data of deviceDataList) {
      const key = data.deviceCode;
      if (!latestMap.has(key) || new Date(data._time) > new Date(latestMap.get(key)._time)) {
        latestMap.set(key, data);
      }
    }
    return Array.from(latestMap.values());
  }

  async runDetection() {
    console.log(`[${new Date().toISOString()}] Starting alert detection...`);

    try {
      const rules = await AlertRule.findAll({ where: { enabled: true } });
      console.log(`Found ${rules.length} active alert rules`);

      const deviceTypes = [...new Set(rules.map(r => r.deviceType))];
      
      for (const deviceType of deviceTypes) {
        const deviceDataHistory = await this.getDeviceDataHistory(deviceType);
        const latestDeviceData = this.getLatestDeviceData(deviceDataHistory);
        const typeRules = rules.filter(r => r.deviceType === deviceType);

        for (const rule of typeRules) {
          const triggeredDevices = await this.checkRule(rule, latestDeviceData);
          
          for (const device of triggeredDevices) {
            await this.createAlertRecord(rule, device);
            console.log(`Alert triggered: ${rule.name} for device ${device.deviceCode}, stable value: ${device.stableValue || device._value}`);
          }
        }
      }

      console.log(`[${new Date().toISOString()}] Alert detection completed`);
    } catch (error) {
      console.error('Error in alert detection:', error);
    }
  }

  start() {
    if (this.isRunning) return;

    this.isRunning = true;
    console.log(`Alert detection service started, checking every ${this.checkInterval}ms`);
    
    this.runDetection();
    
    this.intervalId = setInterval(() => {
      this.runDetection();
    }, this.checkInterval);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('Alert detection service stopped');
  }
}

module.exports = new AlertDetectionService();
