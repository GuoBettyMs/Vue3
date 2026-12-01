import { GlobalFunction } from "@/utils/GlobalFunction.js" 
import { PackBase } from "../packBase.js"

const PD_FDDO_t={
    type:0,
    reserved:0,
    voltage_50mv:0,
    reserved1:0,
    current_10ma:0
}
const PD_APDO_t={
    type:0,
    reserved:0,
    max_current_50ma:0,
    max_voltage_100mv:0,
    min_voltage_100mv:0,
}
const PD_EPRAVS_t={
    type:0,
    reserved:0,
    max_voltage_100mv:0,
    min_voltage_100mv:0,
    power_w:0,
}
class PDOResp extends PackBase{
    static CMD_WORD = 0xD1;
    index = 0
    constructor(index){
        super()
        this.index = index
        this.pdoId = -1         //父行索引
        this.pdoName = ""       //父行名称
        this.pdoPower = 0       //父行功率
        this.pdoNumber = 0      //子行总数
        this.pdoData = 0        //子行结构体数据
        this.pdoList = []       //子行总数据, 有 pdoNumber 个 pdoData
    }
    parse(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        let names = [];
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

        this.pdoId = cmd[index++] & 0xFF

        for(let i = 0;i < 16;i++){
            names.push(cmd[index++] & 0xFF)
        }
        this.pdoName = GlobalFunction.bytesToString(names)

        this.pdoPower = cmd[index++] & 0xFF
        this.pdoNumber = cmd[index++] & 0xFF
        
        for(let j = 0;j<this.pdoNumber;j++){
            this.pdoData = cmd[index++] & 0xFF            
            this.pdoData |= (cmd[index++] & 0xFF) << 8
            this.pdoData |= (cmd[index++] & 0xFF) << 16
            this.pdoData |= (cmd[index++] & 0xFF) << 24
            
            // this.pdoList.push(parseBytesToPDO(this.pdoData))
            if(j<5){
                this.pdoList.push(parseBytesToFPDO(this.pdoData))
            }else if(j<6){
                this.pdoList.push(parseBytesToAPDO(this.pdoData))
            }else if(j<7){
                this.pdoList.push(parseBytesToSPRAVA(this.pdoData))
            }else if(j == 8){
                this.pdoList.push(parseBytesToEPRAVS(this.pdoData))
            }else{
                this.pdoList.push(parseBytesToFPDO(this.pdoData))
            }
            this.pdoData = 0
        }
        

    }
}
function parseBytesToEPRAVS(value){
    // 确保输入是4字节的Uint8Array
    if (value.length < 32) {
        throw new Error("输入必须是4字节的Uint8Array");
    }
    
    
    // 解析第一个16位
    const firstWord = value & 0xFFFF;
    // 解析第二个16位
    const secondWord = (value >> 16) & 0xFFFF;
    
    // 提取各个字段
    const type = firstWord & 0x07; // 低3位
    
    return {
        type:type == 0 ? false : true,
        reserved:(firstWord >> 3) & 0x0F,
        max_voltage_100mv:((firstWord >> 7) & 0x1FF) * 0.1,
        min_voltage_100mv:(secondWord & 0xFF) * 0.1,
        power:((secondWord >> 8) & 0xFF) 
    }
}
function parseBytesToFPDO(value){
    // 确保输入是4字节的Uint8Array
    if (value.length < 32) {
        throw new Error("输入必须是4字节的Uint8Array");
    }
    
    // // 将4字节转换为32位无符号整数
    // const dataView = new DataView(bytes.buffer);
    // const value = dataView.getUint32(0, true); // 使用小端字节序
    
    // 解析第一个16位
    const firstWord = value & 0xFFFF;
    // 解析第二个16位
    const secondWord = (value >> 16) & 0xFFFF;
    
    // 提取各个字段
    const type = firstWord & 0x07; // 低3位
    // console.log("current_10ma",((secondWord >> 6) & 0x3FF) * 0.01);
    
    return {
        type:type == 0 ? false : true,
        reserved:(firstWord >> 3) & 0x07,
        voltage_50mv:((firstWord >> 6) & 0x3FF) * 0.05,
        reserved1:secondWord & 0x3F,
        current_10ma:parseFloat(((secondWord >> 6) & 0x3FF) * 0.01)
    }
}
function parseBytesToSPRAVA(value){
    // 确保输入是4字节的Uint8Array
    if (value.length < 32) {
        throw new Error("输入必须是4字节的Uint8Array");
    }
    
    // // 将4字节转换为32位无符号整数
    // const dataView = new DataView(bytes.buffer);
    // const value = dataView.getUint32(0, true); // 使用小端字节序
    
    // 解析第一个16位
    const firstWord = value & 0xFFFF;
    // 解析第二个16位
    const secondWord = (value >> 16) & 0xFFFF;
    
    // 提取各个字段
    const type = firstWord & 0x07; // 低3位
    return {
        type:type == 0 ? false : true,
        reserved:(firstWord >> 3) & 0x07,
        max_current15V_10ma:((firstWord >> 6) & 0x3FF) * 0.01,
        reserved1:(secondWord & 0x3F) ,
        max_current20V_10ma:((secondWord >> 6) & 0x3FF) * 0.01
}
}
function parseBytesToAPDO(value){
    // 确保输入是4字节的Uint8Array
    if (value.length < 32) {
        throw new Error("输入必须是4字节的Uint8Array");
    }
    
    // // 将4字节转换为32位无符号整数
    // const dataView = new DataView(bytes.buffer);
    // const value = dataView.getUint32(0, true); // 使用小端字节序
    
    // 解析第一个16位
    const firstWord = value & 0xFFFF;
    // 解析第二个16位
    const secondWord = (value >> 16) & 0xFFFF;
    
    // 提取各个字段
    const type = firstWord & 0x07; // 低3位
    return {
        type:type == 0 ? false : true,
        reserved:(firstWord >> 3) & 0x3F,
        max_current_50ma:((firstWord >> 9) & 0x1FF) * 0.05,
        max_voltage_100mv:(secondWord & 0xFF) * 0.1,
        min_voltage_100mv:((secondWord >> 8) & 0xFF) * 0.1
}
}
function parseBytesToPDO(value) {
    // 确保输入是4字节的Uint8Array
    if (value.length < 32) {
        throw new Error("输入必须是4字节的Uint8Array");
    }
    
    // // 将4字节转换为32位无符号整数
    // const dataView = new DataView(bytes.buffer);
    // const value = dataView.getUint32(0, true); // 使用小端字节序
    
    // 解析第一个16位
    const firstWord = value & 0xFFFF;
    // 解析第二个16位
    const secondWord = (value >> 16) & 0xFFFF;
    
    // 提取各个字段
    const type = firstWord & 0x07; // 低3位
    
    
    switch (type) {
        case 0:
            return {
                type:type
            } // Disable类型使用基础类
        case 1:
        case 3:
            return {
                type:type,
                reserved:(firstWord >> 3) & 0x07,
                voltage_50mv:((firstWord >> 6) & 0x3FF) * 0.05,
                reserved1:secondWord & 0x3F,
                current_10ma:((secondWord >> 6) & 0x3FF) * 0.01
            }
        case 2:
            return {
                type:type,
                reserved:(firstWord >> 3) & 0x3F,
                max_current_50ma:((firstWord >> 9) & 0x1FF) * 0.05,
                max_voltage_100mv:(secondWord & 0xFF) * 0.1,
                min_voltage_100mv:((secondWord >> 8) & 0xFF) * 0.1
            }
        case 4:
            return {
                type:type,
                reserved:(firstWord >> 3) & 0x0F,
                max_voltage_100mv:((firstWord >> 7) & 0x1FF) * 0.1, //V
                min_voltage_100mv:(secondWord  & 0xFF) * 0.1,
                power_w: (secondWord >> 8 & 0xFF)
            }
        default:
            return{
                
            }
    }
   
}

export{
    PDOResp
}
