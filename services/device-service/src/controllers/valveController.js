const { Valve, Device, sequelize } = require('../models');
const Joi = require('joi');

const valveSchema = Joi.object({
  deviceId: Joi.string().uuid().required(),
  valveType: Joi.string().valid('gate', 'butterfly', 'ball', 'check').allow(null),
  diameter: Joi.number().allow(null),
  maxPressure: Joi.number().allow(null),
  currentState: Joi.string().valid('open', 'closed', 'partial').default('closed'),
  openPercent: Joi.number().default(0),
  isControllable: Joi.boolean().default(true),
  communicationProtocol: Joi.string().valid('modbus', 'mqtt', 'http', 'other').allow(null),
  responseTimeout: Joi.number().default(5000),
  maxRetries: Joi.number().default(3)
});

const commandQueue = new Map();

async function sendValveCommand(valve, targetOpenPercent) {
  return new Promise((resolve, reject) => {
    const commandId = `cmd_${Date.now()}_${valve.id}`;
    
    const command = {
      id: commandId,
      valveId: valve.id,
      deviceCode: valve.Device?.code || valve.id,
      targetOpenPercent,
      status: 'pending',
      retries: 0,
      maxRetries: valve.maxRetries || 3,
      createdAt: new Date()
    };

    commandQueue.set(commandId, command);

    const executeCommand = async () => {
      console.log(`[${commandId}] 发送阀门控制指令, 目标开度: ${targetOpenPercent}%, 重试次数: ${command.retries}/${command.maxRetries}`);
      
      const timeout = valve.responseTimeout || 5000;
      
      const timeoutId = setTimeout(() => {
        command.status = 'sent';
        
        const successRate = valve.isControllable ? 0.85 : 0.3;
        const isSuccess = Math.random() < successRate;
        
        if (isSuccess) {
          command.status = 'success';
          command.completedAt = new Date();
          commandQueue.delete(commandId);
          resolve({ success: true, commandId });
        } else {
          command.retries++;
          command.status = 'failed';
          
          if (command.retries < command.maxRetries) {
            console.log(`[${commandId}] 指令失败, 准备重试 (${command.retries}/${command.maxRetries})`);
            setTimeout(executeCommand, 1000);
          } else {
            command.failedAt = new Date();
            commandQueue.delete(commandId);
            reject(new Error(`指令执行失败, 已重试 ${command.maxRetries} 次`));
          }
        }
      }, Math.min(timeout / 2, 3000));

      command.timeoutId = timeoutId;
    };

    setTimeout(executeCommand, 100);
  });
}

exports.getAllValves = async (req, res) => {
  try {
    const { currentState, isControllable } = req.query;
    const where = {};
    if (currentState) where.currentState = currentState;
    if (isControllable !== undefined) where.isControllable = isControllable;

    const valves = await Valve.findAll({
      where,
      include: [
        { model: Device, attributes: ['id', 'name', 'code', 'status', 'areaId'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: valves });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getValveById = async (req, res) => {
  try {
    const valve = await Valve.findByPk(req.params.id, {
      include: [Device]
    });
    if (!valve) {
      return res.status(404).json({ success: false, message: '阀门不存在' });
    }
    res.json({ success: true, data: valve });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createValve = async (req, res) => {
  try {
    const { error, value } = valveSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const device = await Device.findByPk(value.deviceId);
    if (!device) {
      return res.status(400).json({ success: false, message: '关联设备不存在' });
    }

    const existingValve = await Valve.findOne({ where: { deviceId: value.deviceId } });
    if (existingValve) {
      return res.status(400).json({ success: false, message: '该设备已关联阀门' });
    }

    const valve = await Valve.create(value);
    res.status(201).json({ success: true, data: valve });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateValve = async (req, res) => {
  try {
    const { error, value } = valveSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const valve = await Valve.findByPk(req.params.id);
    if (!valve) {
      return res.status(404).json({ success: false, message: '阀门不存在' });
    }

    if (value.deviceId !== valve.deviceId) {
      const existingValve = await Valve.findOne({ where: { deviceId: value.deviceId } });
      if (existingValve) {
        return res.status(400).json({ success: false, message: '该设备已关联阀门' });
      }
    }

    await valve.update(value);
    res.json({ success: true, data: valve });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.controlValve = async (req, res) => {
  const t = await sequelize.transaction();
  
  try {
    const { valveId, openPercent, forceUpdate = false } = req.body;
    const valve = await Valve.findByPk(valveId, {
      include: [Device],
      transaction: t
    });
    
    if (!valve) {
      await t.rollback();
      return res.status(404).json({ success: false, message: '阀门不存在' });
    }

    if (!valve.isControllable && !forceUpdate) {
      await t.rollback();
      return res.status(400).json({ success: false, message: '该阀门不可远程控制' });
    }

    let currentState = 'partial';
    if (openPercent <= 0) {
      currentState = 'closed';
    } else if (openPercent >= 100) {
      currentState = 'open';
    }

    await valve.update({
      openPercent,
      currentState,
      lastOperationTime: new Date(),
      operationStatus: 'executing'
    }, { transaction: t });

    await t.commit();

    let commandSuccess = false;
    let errorMessage = '';

    try {
      await sendValveCommand(valve, openPercent);
      commandSuccess = true;
      
      await valve.update({
        operationStatus: 'success'
      });
    } catch (cmdError) {
      errorMessage = cmdError.message;
      await valve.update({
        operationStatus: 'failed',
        lastError: errorMessage
      });
    }

    if (commandSuccess) {
      res.json({ 
        success: true, 
        message: '阀门控制成功', 
        data: { 
          id: valveId, 
          openPercent, 
          currentState,
          commandExecuted: commandSuccess
        } 
      });
    } else {
      res.json({ 
        success: false, 
        message: `阀门指令下发失败: ${errorMessage}`, 
        data: { 
          id: valveId, 
          openPercent: valve.openPercent, 
          currentState: valve.currentState,
          commandExecuted: false,
          error: errorMessage
        } 
      });
    }
  } catch (error) {
    if (!t.finished) await t.rollback();
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getValveStatus = async (req, res) => {
  try {
    const valve = await Valve.findByPk(req.params.id);
    if (!valve) {
      return res.status(404).json({ success: false, message: '阀门不存在' });
    }

    res.json({ 
      success: true, 
      data: {
        id: valve.id,
        currentState: valve.currentState,
        openPercent: valve.openPercent,
        operationStatus: valve.operationStatus,
        lastOperationTime: valve.lastOperationTime,
        lastError: valve.lastError,
        isControllable: valve.isControllable
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteValve = async (req, res) => {
  try {
    const valve = await Valve.findByPk(req.params.id);
    if (!valve) {
      return res.status(404).json({ success: false, message: '阀门不存在' });
    }

    await valve.destroy();
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
