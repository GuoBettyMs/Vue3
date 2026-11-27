
import { PackBase } from "../packBase.js";
class ProgramModel{
    remoteCon = 0 //远程控制默认为开
    programControl = 0
    output = 0
    model = 0
}
export class ProgramResp extends PackBase {
    static CMD_WORD = 0xDF;
    index = 0
    isWave = false
    constructor(index) {
        super()
        this.index = index
        this.outState = -1
        this.batteryState = 0  //-1
        this.percentage = 0
        this.voltage = 0
        this.current = 0
        this.workingTime = 0
        this.energy = 0
        this.power = 0
        this.workingIndex = 0 
        this.output = 0
        this.model = 0
        this.temperature = 0
        this.isStop = 0
        this.frequency = 0

        this.eMark = 0
        this.eMarkGen = 0
        this.eMarkType = 0
        this.eMarkProfile = 0
        this.eMarkVoltage = 0
        this.eMarkCurrent = 0
        this.eMarkPower = 0
        this.eMarkEPR = 0
        this.eMarkDelay = 0//0
        this.eMarkSpeed = 0
        this.eMarkFormat = 0
        this.eMarkId = 0
        this.eMarkCertStat = 0
        this.eMarkProduct = 0
        this.eMarkCable = 0
        this.eMarkSVid = 0
        this.eMarkTbt= 0
        this.chargeError = 0
        this.waveTime = 0
        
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

        this.workingIndex = cmd[index++] & 0xFF
        this.output = cmd[index++] & 0xFF
        this.model = cmd[index++] & 0xFF
        this.temperature = cmd[index++] & 0xFF
        this.isStop = cmd[index++] & 0xFF

        this.frequency = cmd[index++] & 0xFF
        this.frequency |= (cmd[index++] & 0xFF) << 8
        this.frequency |= (cmd[index++] & 0xFF) << 16
        this.frequency |= (cmd[index++] & 0xFF) << 24

        this.eMark = cmd[index++] & 0xFF
        this.eMarkGen = cmd[index++] & 0xFF
        this.eMarkType = cmd[index++] & 0xFF
        this.eMarkProfile = cmd[index++] & 0xFF
        this.eMarkProfile |= (cmd[index++] & 0xFF) << 8
        this.eMarkVoltage = cmd[index++] & 0xFF
        this.eMarkCurrent = cmd[index++] & 0xFF
        this.eMarkPower = cmd[index++] & 0xFF
        this.eMarkEPR= cmd[index++] & 0xFF
        this.eMarkDelay = cmd[index++] & 0xFF
        this.eMarkSpeed = cmd[index++] & 0xFF
        this.eMarkFormat = cmd[index++] & 0xFF

        this.eMarkId = cmd[index++] & 0xFF
        this.eMarkId |= (cmd[index++] & 0xFF) << 8
        this.eMarkId |= (cmd[index++] & 0xFF) << 16
        this.eMarkId |= (cmd[index++] & 0xFF) << 24

        this.eMarkCertStat = cmd[index++] & 0xFF
        this.eMarkCertStat |= (cmd[index++] & 0xFF) << 8
        this.eMarkCertStat |= (cmd[index++] & 0xFF) << 16
        this.eMarkCertStat |= (cmd[index++] & 0xFF) << 24

        this.eMarkProduct = cmd[index++] & 0xFF
        this.eMarkProduct |= (cmd[index++] & 0xFF) << 8
        this.eMarkProduct |= (cmd[index++] & 0xFF) << 16
        this.eMarkProduct |= (cmd[index++] & 0xFF) << 24

        this.eMarkCable = cmd[index++] & 0xFF
        this.eMarkCable |= (cmd[index++] & 0xFF) << 8
        this.eMarkCable |= (cmd[index++] & 0xFF) << 16
        this.eMarkCable |= (cmd[index++] & 0xFF) << 24

        this.eMarkSVid = cmd[index++] & 0xFF
        this.eMarkSVid |= (cmd[index++] & 0xFF) << 8
        this.eMarkSVid |= (cmd[index++] & 0xFF) << 16
        this.eMarkSVid |= (cmd[index++] & 0xFF) << 24

        this.eMarkTbt = cmd[index++] & 0xFF
        this.eMarkTbt |= (cmd[index++] & 0xFF) << 8
        this.eMarkTbt |= (cmd[index++] & 0xFF) << 16
        this.eMarkTbt |= (cmd[index++] & 0xFF) << 24

        if((this.index == 5 && values[0] > 67) || (this.index == 2 && values.length > 64)){
            this.chargeError = cmd[index++] & 0xFF
            this.chargeError |= (cmd[index++] & 0xFF) << 8
        }
        if ((this.index == 5 && values[0] > 69) || (this.index == 2 && values.length > 66)) {
            this.isWave = true
            this.waveTime = cmd[index++] & 0xFF
            this.waveTime |= (cmd[index++] & 0xFF) << 8
            this.waveTime |= (cmd[index++] & 0xFF) << 16
            this.waveTime |= (cmd[index++] & 0xFF) << 24
        }    
    }
}
export{
    ProgramModel
}