import { PackBase } from "../packBase.js";

export class DP3005Resp extends PackBase {
    static CMD_WORD = 0xC3;
    index = 0
    isWave = false
    constructor(index) {
        super()
        this.index = index
        this.outState = 0
        this.batteryState = 0  //-1
        this.percentage = 0
        this.voltage = 0
        this.setVoltage = 0
        this.current = 0
        this.setCurrent = 0
        this.workingTime = 0
        this.energy = 0
        this.power = 0
        this.currentOver = 0
        this.realChange = 0
        this.voltageSlow = 0
        this.output = 0
        this.model = 0
        this.voltageBoard = 0
        this.currentBoard = 0
        this.temperature = 0
        this.chargeError = 0
        this.wavePause = 0
        this.waveTime = 0
    }
    parse(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        const cmd = values;
        let index = this.index;
        // let prevIsAA = false;

        // for (const value of values) {
        //     const currentIsAA = value === 0xAA;
        //     // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
        //     if (!(currentIsAA && prevIsAA)) {
        //         cmd.push(value);
        //     }
        //     prevIsAA = currentIsAA;
        // }


        this.outState = cmd[index++] & 0xFF
        this.batteryState = cmd[index++] & 0xFF
        this.percentage = cmd[index++] & 0xFF

        this.voltage = cmd[index++] & 0xFF
        this.voltage |= (cmd[index++] & 0xFF) << 8

        this.setVoltage = cmd[index++] & 0xFF
        this.setVoltage |= (cmd[index++] & 0xFF) << 8

        this.current = cmd[index++] & 0xFF
        this.current |= (cmd[index++] & 0xFF) << 8

        this.setCurrent = cmd[index++] & 0xFF
        this.setCurrent |= (cmd[index++] & 0xFF) << 8

        this.workingTime = cmd[index++] & 0xFF
        this.workingTime |= (cmd[index++] & 0xFF) << 8
        this.workingTime |= (cmd[index++] & 0xFF) << 16
        this.workingTime |= (cmd[index++] & 0xFF) << 24

        this.energy = cmd[index++] & 0xFF
        this.energy |= (cmd[index++] & 0xFF) << 8
        this.energy |= (cmd[index++] & 0xFF) << 16
        this.energy |= (cmd[index++] & 0xFF) << 24

        this.power = cmd[index++] & 0xFF
        this.power |= (cmd[index++] & 0xFF) << 8

        this.currentOver = cmd[index++] & 0xFF
        this.realChange = cmd[index++] & 0xFF
        this.voltageSlow = cmd[index++] & 0xFF
        this.output = cmd[index++] & 0xFF
        this.model = cmd[index++] & 0xFF
        this.voltageBoard = cmd[index++] & 0xFF
        this.currentBoard = cmd[index++] & 0xFF
        this.temperature = cmd[index++] & 0xFF
        if ((this.index == 5 && values[0] > 34) || (this.index == 2 && values.length > 31)) {
            this.chargeError = cmd[index++] & 0xFF
            this.chargeError |= (cmd[index++] & 0xFF) << 8
        }
        if ((this.index == 5 && values[0] > 36) || (this.index == 2 && values.length > 33)) {
            this.isWave = true
            this.wavePause = cmd[index++] & 0xFF
            this.waveTime = cmd[index++] & 0xFF
            this.waveTime |= (cmd[index++] & 0xFF) << 8
            this.waveTime |= (cmd[index++] & 0xFF) << 16
            this.waveTime |= (cmd[index++] & 0xFF) << 24
        }

    }
}