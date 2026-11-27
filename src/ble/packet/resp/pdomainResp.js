
import { PackBase } from "../packBase.js";
class PDOModel{
    remoteCon = 0 //远程控制默认为开
    pdoIndex = 0
    updateBool = 0
    output = 0
    model = 0

}
export class PDOMainResp extends PackBase {
    static CMD_WORD = 0xE7;
    constructor() {
        super()
        this.outState = -1
        this.batteryState = 0  //-1
        this.percentage = 0
        this.voltage = 0
        this.current = 0
        this.workingTime = 0
        this.energy = 0
        this.power = 0
        this.eMark = 0
        this.output = 0
        this.model = 0
        this.temperature = 0
    }
    parse(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        const cmd = [];
        let index = 5;
        let prevIsAA = false;

        for (const value of values) {
            const currentIsAA = value === 0xAA;
            // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
            if (!(currentIsAA && prevIsAA)) {
                cmd.push(value);
            }
            prevIsAA = currentIsAA;
        }


        this.outState = cmd[index++] & 0xFF
        this.batteryState = cmd[index++] & 0xFF
        this.percentage = cmd[index++] & 0xFF

        this.voltage = cmd[index++] & 0xFF
        this.voltage |= (cmd[index++] & 0xFF) << 8

        this.current = cmd[index++] & 0xFF
        this.current |= (cmd[index++] & 0xFF) << 8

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

        this.eMark = cmd[index++] & 0xFF
        this.eMark |= (cmd[index++] & 0xFF) << 8
        this.eMark |= (cmd[index++] & 0xFF) << 16
        this.eMark |= (cmd[index++] & 0xFF) << 24

        this.output = cmd[index++] & 0xFF
        this.model = cmd[index++] & 0xFF
        this.temperature = cmd[index++] & 0xFF

    }
}
export{
    PDOModel
}