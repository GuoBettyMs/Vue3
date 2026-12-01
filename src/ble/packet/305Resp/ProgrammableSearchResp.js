import { PackBase } from "../packBase.js";
import { GlobalFunction } from "@/utils/GlobalFunction.js"
class ProgrammableSearchResp extends PackBase{
    static CMD_WORD = 0xD5;
    index = 0
    constructor(index){
        super()
        this.index = index
        this.listNumber = 0         //父行总数
        this.ProgrammableList = []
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
        this.listNumber = cmd[index++] & 0xFF
        
        for(let i = 0;i<this.listNumber;i++){
            const nameBytes = cmd.slice(index, index + 16);
            index += 16;
            let currentName = GlobalFunction.bytesToString(nameBytes)
            let dataNum = cmd[index++] & 0xFF
            this.ProgrammableList.push(
                {
                    name:currentName,           //父行名称
                    num:dataNum                 //父行嵌套的子行总数,每行子行内容为电压、电流、时间
                }
            )
        }

    }
}
class ProgrammableOutputResp extends PackBase{
    static CMD_WORD = 0xD9;
    index = 0
    id = -1
    // frequency = 0
    ProgrammableDatas=[]
    constructor(index){
        super()
        this.index = index
    }
    parse(number,values) {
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
        this.id = cmd[index++] & 0xFF
        for(let i = 0;i<number;i++){

            let voltage = 0
            let current = 0
            let time = 0

            voltage = cmd[index++] & 0xFF
            voltage |= (cmd[index++] & 0xFF) << 8
            voltage |= (cmd[index++] & 0xFF) << 16
            voltage |= (cmd[index++] & 0xFF) << 24

            current = cmd[index++] & 0xFF
            current |= (cmd[index++] & 0xFF) << 8
            current |= (cmd[index++] & 0xFF) << 16
            current |= (cmd[index++] & 0xFF) << 24

            time = cmd[index++] & 0xFF
            time |= (cmd[index++] & 0xFF) << 8
            time |= (cmd[index++] & 0xFF) << 16
            time |= (cmd[index++] & 0xFF) << 24
            
            this.ProgrammableDatas.push(
                {
                    V: i == number - 1 && time / 10 == 0 ? voltage :  voltage / 1000,//mv->v
                    A: i == number - 1 && time / 10 == 0 ? current : current / 1000,
                    S:time / 10
                }
            )
        }

    }
}

export{
    ProgrammableSearchResp,
    ProgrammableOutputResp
}