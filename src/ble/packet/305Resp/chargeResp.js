
import { PackBase } from "../packBase.js";
class ChargeModel{
    remoteCon = 0 //远程控制默认为开
    batteryType = 0
    capacityVoltage = 0
    cells = 0
    current = 0
    output = 0
    model = 0
}

export class ChargeResp extends PackBase {
    static CMD_WORD = 0xED;
    index = 0
    isWave = false

    constructor(index) {
        super()
        this.index = index
        this.batteryState = -1  //-1
        this.percentage = 0
        this.current = 0
        this.capacityCurrent = 0
        this.batteryType = 0
        this.cells = 0
        this.voltage = 0
        this.energy = 0
        this.workingTime = 0
        this.power = 0
        this.chargeFull = 0
        this.output = 0
        this.model = 0
        this.temperature = 0
        this.chargeError = 0
    }
    parse(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        const cmd = values;
        let index = this.index ;
        // let prevIsAA = false;

        // for (const value of values) {
        //     const currentIsAA = value === 0xAA;
        //     // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
        //     if (!(currentIsAA && prevIsAA)) {
        //         cmd.push(value);
        //     }
        //     prevIsAA = currentIsAA;
        // }


        this.batteryState = cmd[index++] & 0xFF
        this.percentage = cmd[index++] & 0xFF

        this.current = cmd[index++] & 0xFF
        this.current |= (cmd[index++] & 0xFF) << 8

        this.capacityCurrent = cmd[index++] & 0xFF
        this.capacityCurrent |= (cmd[index++] & 0xFF) << 8
        this.capacityCurrent |= (cmd[index++] & 0xFF) << 16
        this.capacityCurrent |= (cmd[index++] & 0xFF) << 24

        this.batteryType = cmd[index++] & 0xFF
        this.cells = cmd[index++] & 0xFF

        this.voltage = cmd[index++] & 0xFF
        this.voltage |= (cmd[index++] & 0xFF) << 8

        this.energy = cmd[index++] & 0xFF
        this.energy |= (cmd[index++] & 0xFF) << 8
        this.energy |= (cmd[index++] & 0xFF) << 16
        this.energy |= (cmd[index++] & 0xFF) << 24

        this.workingTime = cmd[index++] & 0xFF
        this.workingTime |= (cmd[index++] & 0xFF) << 8
        this.workingTime |= (cmd[index++] & 0xFF) << 16
        this.workingTime |= (cmd[index++] & 0xFF) << 24

        this.power = cmd[index++] & 0xFF
        this.power |= (cmd[index++] & 0xFF) << 8

        this.chargeFull = cmd[index++] & 0xFF
        this.output = cmd[index++] & 0xFF
        this.model = cmd[index++] & 0xFF
        this.temperature = cmd[index++] & 0xFF
        if((this.index == 5 && values[0] > 31) || (this.index == 2 && values.length > 28)){
            this.chargeError = cmd[index++] & 0xFF
            this.chargeError |= (cmd[index++] & 0xFF) << 8
            this.chargeError |= (cmd[index++] & 0xFF) << 16
            this.chargeError |= (cmd[index++] & 0xFF) << 24
        } 
        // this.chargeError = cmd[index++] & 0xFF
        
    }
}
export class ChargeInfoResp extends PackBase {
    static CMD_WORD = 0xEB;
    index = 0
    constructor(index) {
        super()
        this.index = index
        this.batteryType = 0
        this.capacityVoltage = 0
        this.cells = 0
        this.current = 0
        this.prevBatteryType = 0
        this.prevCells= 0
        this.prevCapacityCurrent = 0
        this.prevEnergy = 0
        this.prevWorkingTime = 0

    }
    parse(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        const cmd = values;
        let index = this.index ;

        this.batteryType = cmd[index++] & 0xFF

        this.capacityVoltage = cmd[index++] & 0xFF
        this.capacityVoltage |= (cmd[index++] & 0xFF) << 8

        this.cells = cmd[index++] & 0xFF

        this.current = cmd[index++] & 0xFF
        this.current |= (cmd[index++] & 0xFF) << 8

        this.prevBatteryType = cmd[index++] & 0xFF
        this.prevCells = cmd[index++] & 0xFF


        this.prevCapacityCurrent = cmd[index++] & 0xFF
        this.prevCapacityCurrent |= (cmd[index++] & 0xFF) << 8
        this.prevCapacityCurrent |= (cmd[index++] & 0xFF) << 16
        this.prevCapacityCurrent |= (cmd[index++] & 0xFF) << 24

        this.prevEnergy = cmd[index++] & 0xFF
        this.prevEnergy |= (cmd[index++] & 0xFF) << 8
        this.prevEnergy |= (cmd[index++] & 0xFF) << 16
        this.prevEnergy |= (cmd[index++] & 0xFF) << 24

        this.prevWorkingTime = cmd[index++] & 0xFF
        this.prevWorkingTime |= (cmd[index++] & 0xFF) << 8
        this.prevWorkingTime |= (cmd[index++] & 0xFF) << 16
        this.prevWorkingTime |= (cmd[index++] & 0xFF) << 24
        

    }
}
export{
    ChargeModel,
    
}