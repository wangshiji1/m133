const { queryApi } = require('../config/influxdb');
const { AlertRule, AlertRecord } = require('../models');
const redisClient = require('../config/redis');

class LeakDetectionService {
  constructor() {
    this.isRunning = false;
    this.checkInterval = 300000;
    this.intervalId = null;
    this.pressureDropThreshold = -0.05;
    this.flowIncreaseThreshold = 0.15;
    this.nightFlowThreshold = 0.05;
  }

  async getFlowPressureHistory(areaId, hours = 24) {
    const fluxQuery = `from(bucket: "${process.env.INFLUXDB_BUCKET || 'water-data'}")
      |> range(start: -${hours}h)
      |> filter(fn: (r) => r._field == "value")
      |> filter(fn: (r) => r.areaId == "${areaId}")
      |> filter(fn: (r) => r.deviceType == "pressure" or r.deviceType == "flow")
      |> keep(columns: ["_time", "_value", "deviceCode", "deviceType", "areaId", "pipeSectionId"])
      |> sort(columns: ["_time"])
    `;

    try {
      return await queryApi.collectRows(fluxQuery);
    } catch (error) {
      console.error('查询流量压力数据失败:', error.message);
      return [];
    }
  }

  groupDataByDevice(data) {
    const grouped = {};
    for (const row of data) {
      const key = `${row.deviceType}_${row.deviceCode}`;
      if (!grouped[key]) {
        grouped[key] = {
          deviceCode: row.deviceCode,
          deviceType: row.deviceType,
          areaId: row.areaId,
          pipeSectionId: row.pipeSectionId,
          data: []
        };
      }
      grouped[key].data.push({
        time: new Date(row._time),
        value: parseFloat(row._value)
      });
    }
    return Object.values(grouped);
  }

  calculateTrend(dataPoints) {
    if (dataPoints.length < 5) return null;
    
    const sorted = [...dataPoints].sort((a, b) => a.time - b.time);
    const recent = sorted.slice(-20);
    
    const n = recent.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    
    recent.forEach((point, i) => {
      const x = i;
      const y = point.value;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    });
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const avgY = sumY / n;
    
    return {
      slope,
      avg: avgY,
      changeRate: avgY > 0 ? (recent[n - 1].value - recent[0].value) / avgY : 0,
      latest: recent[n - 1].value,
      earliest: recent[0].value
    };
  }

  calculateNightFlow(flowData) {
    if (!flowData || flowData.length === 0) return null;
    
    const nightData = flowData.filter(d => {
      const hour = d.time.getHours();
      return hour >= 1 && hour <= 5;
    });
    
    if (nightData.length < 3) return null;
    
    const avg = nightData.reduce((sum, d) => sum + d.value, 0) / nightData.length;
    return avg;
  }

  calculatePressureFlowCorrelation(pressureData, flowData, timeWindow = 5) {
    if (pressureData.length < 5 || flowData.length < 5) return null;
    
    const pressureTrend = this.calculateTrend(pressureData);
    const flowTrend = this.calculateTrend(flowData);
    
    if (!pressureTrend || !flowTrend) return null;
    
    return {
      pressureSlope: pressureTrend.slope,
      flowSlope: flowTrend.slope,
      pressureChange: pressureTrend.changeRate,
      flowChange: flowTrend.changeRate,
      isAnomaly: pressureTrend.slope < this.pressureDropThreshold && flowTrend.slope > this.flowIncreaseThreshold
    };
  }

  async analyzeAreaLeakRisk(areaId, areaName) {
    const history = await this.getFlowPressureHistory(areaId, 24);
    
    if (history.length === 0) {
      return { areaId, areaName, riskLevel: 'none', confidence: 0, signals: [] };
    }

    const grouped = this.groupDataByDevice(history);
    const pressureDevices = grouped.filter(d => d.deviceType === 'pressure');
    const flowDevices = grouped.filter(d => d.deviceType === 'flow');

    const signals = [];
    let totalScore = 0;
    let maxConfidence = 0;

    for (const flowDevice of flowDevices) {
      const nightFlow = this.calculateNightFlow(flowDevice.data);
      if (nightFlow !== null && nightFlow > this.nightFlowThreshold) {
        signals.push({
          type: 'night_flow',
          deviceCode: flowDevice.deviceCode,
          message: `夜间流量异常 (${nightFlow.toFixed(3)} m³/h)`,
          score: 30,
          value: nightFlow
        });
        totalScore += 30;
        maxConfidence = Math.max(maxConfidence, 0.6);
      }

      const flowTrend = this.calculateTrend(flowDevice.data);
      if (flowTrend && flowTrend.changeRate > 0.2) {
        signals.push({
          type: 'flow_increase',
          deviceCode: flowDevice.deviceCode,
          message: `流量持续上升 (变化率: ${(flowTrend.changeRate * 100).toFixed(1)}%)`,
          score: 25,
          value: flowTrend.changeRate
        });
        totalScore += 25;
        maxConfidence = Math.max(maxConfidence, 0.5);
      }
    }

    for (const pressureDevice of pressureDevices) {
      const pressureTrend = this.calculateTrend(pressureDevice.data);
      if (pressureTrend && pressureTrend.changeRate < -0.1) {
        signals.push({
          type: 'pressure_drop',
          deviceCode: pressureDevice.deviceCode,
          message: `压力持续下降 (变化率: ${(pressureTrend.changeRate * 100).toFixed(1)}%)`,
          score: 35,
          value: pressureTrend.changeRate
        });
        totalScore += 35;
        maxConfidence = Math.max(maxConfidence, 0.55);
      }
    }

    for (const pressureDevice of pressureDevices) {
      for (const flowDevice of flowDevices) {
        if (pressureDevice.pipeSectionId && pressureDevice.pipeSectionId === flowDevice.pipeSectionId) {
          const correlation = this.calculatePressureFlowCorrelation(
            pressureDevice.data,
            flowDevice.data
          );
          
          if (correlation && correlation.isAnomaly) {
            signals.push({
              type: 'correlation_anomaly',
              deviceCode: `${pressureDevice.deviceCode} & ${flowDevice.deviceCode}`,
              message: `压力下降伴随流量上升，疑似泄漏`,
              score: 50,
              value: { pressureChange: correlation.pressureChange, flowChange: correlation.flowChange }
            });
            totalScore += 50;
            maxConfidence = Math.max(maxConfidence, 0.85);
          }
        }
      }
    }

    let riskLevel = 'none';
    if (totalScore >= 80) riskLevel = 'critical';
    else if (totalScore >= 50) riskLevel = 'high';
    else if (totalScore >= 25) riskLevel = 'medium';
    else if (totalScore >= 10) riskLevel = 'low';

    const result = {
      areaId,
      areaName,
      riskLevel,
      totalScore,
      confidence: Math.round(maxConfidence * 100),
      signalCount: signals.length,
      signals: signals.slice(0, 5),
      analyzedAt: new Date()
    };

    await redisClient.setex(
      `leak:risk:${areaId}`,
      3600,
      JSON.stringify(result)
    );

    return result;
  }

  async analyzeAllAreas() {
    try {
      const { default: axios } = await import('axios');
      const res = await axios.get(`${process.env.DEVICE_SERVICE_URL || 'http://localhost:3001'}/api/areas`);
      const areas = res.data?.data || [];

      const results = [];
      for (const area of areas) {
        const result = await this.analyzeAreaLeakRisk(area.id, area.name);
        results.push(result);
        
        if (result.riskLevel === 'high' || result.riskLevel === 'critical') {
          await this.createLeakAlert(area, result);
        }
      }

      return results;
    } catch (error) {
      console.error('泄漏风险分析失败:', error);
      return [];
    }
  }

  async createLeakAlert(area, riskResult) {
    try {
      const existingAlert = await AlertRecord.findOne({
        where: {
          alertType: 'leak_risk',
          areaId: area.id,
          status: 'active'
        }
      });

      if (existingAlert) {
        return existingAlert.update({
          lastTriggeredAt: new Date(),
          triggerCount: existingAlert.triggerCount + 1,
          currentValue: riskResult.totalScore
        });
      }

      const alert = await AlertRecord.create({
        ruleId: null,
        deviceId: null,
        deviceCode: null,
        deviceType: null,
        alertType: 'leak_risk',
        level: riskResult.riskLevel === 'critical' ? 'critical' : 'warning',
        title: `${area.name} - 管网泄漏风险${riskResult.riskLevel === 'critical' ? '严重' : '较高'}`,
        message: `检测到 ${area.name} 存在泄漏风险，风险分值: ${riskResult.totalScore}，置信度: ${riskResult.confidence}%。${riskResult.signals.map(s => s.message).join('; ')}`,
        currentValue: riskResult.totalScore,
        threshold: 50,
        areaId: area.id,
        status: 'active',
        firstTriggeredAt: new Date(),
        lastTriggeredAt: new Date()
      });

      await redisClient.publish('alerts', JSON.stringify({
        type: 'leak_alert',
        alert: alert.toJSON(),
        riskResult
      }));

      return alert;
    } catch (error) {
      console.error('创建泄漏告警失败:', error);
    }
  }

  async getAreaLeakRisk(areaId) {
    try {
      const cached = await redisClient.get(`leak:risk:${areaId}`);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      console.error('获取泄漏风险失败:', error);
      return null;
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log('泄漏风险检测服务已启动');
    
    this.analyzeAllAreas();
    
    this.intervalId = setInterval(() => {
      this.analyzeAllAreas();
    }, this.checkInterval);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('泄漏风险检测服务已停止');
  }
}

module.exports = new LeakDetectionService();
