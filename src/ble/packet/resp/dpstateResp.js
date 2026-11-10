import { getByte } from "@/utils/constant.js" 
import { PackBase } from "../packBase.js" 
class DPStateModel  {
    perLimit = 0
    volume = 0
    screenOff = 0
    shutdown = 0
    screenDirection = 0
    slopeSteps = 0
    // voltageTrack = 0
    // usbLine = 0
    currentOver = 0
    systemCheck = 0
    recover = 0
}
class DPConnectModel  {
    remoteCon = 0//远程控制默认为开
    setVoltage = 0
    setCurrent = 0
    realChange = 0
    voltageSlow = 0
    currentOver = 0
    output = 0
    model = 0
    refresh = 0
}



class DPStateResp extends PackBase{
    static CMD_WORD = 0xC5;
    index = 0
    constructor(index){
        super()
        this.index = index
        this.voltageTrack = 0
        this.stateInfo = new DPStateModel()
        // this.perLimit = 0
        // this.volume = 0
        // this.screenOff = 0
        // this.shutdown = 0
        // this.screenDirection = 0
        // this.slopeSteps = 0
        // this.voltageTrack = 0
        // this.currentOver = 0
        

    }
    parse(values){

        if (values != null) {
            const data = values;
            // let index = 5;
            // let prevIsAA = false;

            // for (const value of values) {
            //     const currentIsAA = value === 0xAA;
            //     // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
            //     if (!(currentIsAA && prevIsAA)) {
            //         data.push(value);
            //     }
            //     prevIsAA = currentIsAA;
            // }
            const indexRef = { index: this.index };
            this.stateInfo.perLimit = getByte(data, indexRef);
            this.stateInfo.volume = getByte(data, indexRef);
            this.stateInfo.screenOff = getByte(data, indexRef);
            this.stateInfo.shutdown = getByte(data, indexRef);
            this.stateInfo.screenDirection = getByte(data, indexRef);
            this.stateInfo.slopeSteps = getByte(data, indexRef);
            this.stateInfo.slopeSteps |= getByte(data, indexRef) << 8;
            // this.voltageTrack = getByte(data, indexRef);
            // this.stateInfo.voltageTrack = getByte(data, indexRef);
            
            this.stateInfo.currentOver = getByte(data, indexRef);
            this.stateInfo.currentOver |= getByte(data, indexRef) << 8;
            // if(data.length == )
            if((this.index == 5 && data[0] > 14) || (this.index == 2 && data.length > 11)){
                this.stateInfo.usbLine = getByte(data, indexRef);
                this.stateInfo.usbLine |= getByte(data, indexRef) << 8;
            }
            

        }
    }
}
export{
    DPStateModel,
    DPConnectModel,
    DPStateResp
}