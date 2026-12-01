class BFirmwareParser {
    constructor() {
        this.firmwareData = new Uint8Array(0);    //固件数据
        this.totalLen = 0                //固件总长度
        this.minAddr = -1                 //起始地址
        this.maxAddr = -1                //终止地址
        this.maxAddrDataLen = 0          //用来记录最大地址所在包的数据长度，用来确定分配数组的大小
        this.lAddr = 0
        this.list = []
        this.checksum = 0
        this.firmwareFile = undefined
        this.downloaderFile = undefined
        this.sendSize = 132
        this.command = 0x80
        this.addMultiple = 4
        this.type = ""
    }
    loadFirmware(data) {
        this.list = []
        // try {
        const uint8Data = data instanceof Uint8Array ? data : new Uint8Array(data);
        const decoder = new TextDecoder('utf-8'); // 默认 UTF-8，也可指定其他编码
        const readString = decoder.decode(uint8Data);
        const readArray = readString.split(/\r?\n/)

        // console.log(readArray.length);
        let fileStruct = {
            start: ":",          //每一条Hex记录的起始字符“:”
            length: 0x00,      //数据的字节数量
            address: 0x0000,     //数据存放的地址
            type: 0xFF,        //HEX记录的类型
            data: [],   //一行最多有16个字节的数据
            check: 0xAA,     //校验和
            offset: 0x0000,     //偏移量
            format: 0x00,     //数据行所从属的记录类型
        }


        for (let i = 0; i < readArray.length; i++) {
            const read = readArray[i];

            // 检查是否以 ":" 开头
            if (read[0] !== ":") {
                console.log("数据不符合（必须以冒号开头）", read, "end", i);
                return false;
            }

            // 提取冒号后的部分并验证是否为有效的十六进制
            const hexPart = read.slice(1).toString();

            if (!this.isValidHexString(hexPart)) {
                console.log("数据不符合十六进制");
                return false;
            }

            // // 检查总长度是否 >= 11（包括冒号）
            if (read.length < 11) {
                console.log("数据不符合（长度不超过11个字符）");
                return false;
            }
            fileStruct.length = parseInt(read.substring(1, 3), 16)
            fileStruct.offset = parseInt(read.substring(3, 7), 16)
            fileStruct.type = parseInt(read.substring(7, 9), 16)
            fileStruct.data = this.hexStringToByteArray(read.substring(9, 9 + fileStruct.length * 2))
            fileStruct.check = parseInt(read.substring(9 + fileStruct.length * 2, 9 + fileStruct.length * 2 + 2), 16)
            if (fileStruct.type == 0x00) {

                switch (fileStruct.format) {
                    case 0x00:
                        this.lAddr = fileStruct.offset
                        break
                    case 0x02:
                        this.lAddr = (fileStruct.address << 4) + fileStruct.offset
                        break
                    case 0x04:
                        this.lAddr = (fileStruct.address << 16) + fileStruct.offset
                        break
                    default:
                        console.log("无效的类型!")
                        return false

                }
                if (this.minAddr < 0) {
                    //第一次
                    this.minAddr = this.lAddr
                } else {
                    if (this.lAddr < this.minAddr) {

                        this.minAddr = Math.min(this.lAddr, this.minAddr)
                    }

                }
                if (this.maxAddr < 0) {
                    //第一次
                    this.maxAddr = this.lAddr
                    this.maxAddrDataLen = fileStruct.data.length

                } else {
                    //引入maxAddr_Data_Len
                    this.maxAddr = Math.max(this.lAddr, this.maxAddr)
                    if (this.lAddr == this.maxAddr) {
                        //更新了最大地址
                        this.maxAddrDataLen = fileStruct.data.length
                    }


                }

                let hexRec = {
                    addr: 0,
                    len: 0,
                    data: []
                }
                hexRec.addr = this.lAddr
                hexRec.len = fileStruct.length
                hexRec.data = fileStruct.data
                var s = ""

                for (let j = 0; j < fileStruct.data.length; j++) {
                    s += fileStruct.data[j].toString(16).padStart(2, '0').toUpperCase();
                }
                //Log.debug("readData: " + s)
                this.list.push(hexRec)
                this.totalLen += hexRec.data.length
                //Log.debug("total size: \(totalLen)")
            } else if (fileStruct.type == 0x01) { //本行的数据类型为“文件结束记录”
                //跳出循环
                fileStruct.format = 0x01
                break
            } else if (fileStruct.type == 0x02) {//本行的数据类型为“扩展段地址记录”
                //扩展段地址记录的数据个数一定是0x02
                if (fileStruct.length != 0x02) {
                    console.log("不正确的长度")
                    return false
                }
                if (fileStruct.offset != 0x0000) {
                    console.log("不正确的地址")
                    return false
                }
                //更改从属的数据类型
                fileStruct.format = 0x02
                //获取段地址
                let data = fileStruct.data
                fileStruct.address = Int(data[0])
                fileStruct.address <<= 8
                fileStruct.address |= Int(data[1])
            } else if (fileStruct.type == 0x03) {
                console.log("起始段地址记录:忽略")
            } else if (fileStruct.type == 0x04) {
                //扩展线性地址记录中的数据个数一定是0x02
                if (fileStruct.length != 0x02) {
                    v("不正确的长度")
                    return false
                }
                if (fileStruct.offset != 0x0000) {
                    console.log("不正确的地址")
                    return false
                }
                //更改从属的数据类型
                fileStruct.format = 0x04
                //获取段地址
                let data = fileStruct.data
                fileStruct.address = Int(data[0])
                fileStruct.address <<= 8
                fileStruct.address |= Int(data[1])

            } else if (fileStruct.type == 0x05) {
                console.log("开始线性地址记录:忽略")
            } else {
                console.log("此类型未定义")
            }
        }
        console.log("最后的总大小:\(totalLen)",this.totalLen)
        console.log("起始地址: \(minAddr)",this.minAddr)
        console.log("终止地址: \(maxAddr)",this.maxAddr)
        console.log("最大地址: \(maxAddrDataLen)",this.maxAddrDataLen)

        //由于地址不连续，totalLen 可能缺少
        //数组可能由maxAddr-minAddr+maxAddr_Data_Len分配
        let realSize = this.maxAddr - this.minAddr + this.maxAddrDataLen
        if (realSize != this.totalLen) {
            console.log("hex文件地址不连续：realSize->\(+realSize) totalLen\(totalLen) + \(String(describing: read))",realSize)
        }


        this.totalLen = Math.max(realSize, this.totalLen)
        // 初始化固件数据数组，填充0
        let firmwareDatas = new Uint8Array(this.totalLen).fill(0);
        
        // 填充固件数据
        for (let i = 0; i < this.list.length; i++) {
            const offset = this.list[i].addr - this.minAddr;
            for (let b = 0; b < this.list[i].data.length; b++) {
                firmwareDatas[offset + b] = this.list[i].data[b];
            }
        }
        // 计算校验和
        this.checksum = 0; // 使用BigInt处理大整数运算
        this.firmwareData = firmwareDatas;


        for (let i = 0; i < this.firmwareData.length; i += 4) {
            // 处理可能的数组越界情况
            let value = this.firmwareData[i] & 0xFF;
            value |= (this.firmwareData[i + 1] & 0xFF) << 8;
            value |= (this.firmwareData[i + 2] & 0xFF) << 16;
            value |= (this.firmwareData[i + 3] & 0xFF) << 24;

            this.checksum += value;
            this.checksum &= 0xFFFFFFFF; // 与操作保持在32位内

            // 调试日志（需要时取消注释）
            // console.debug(`当前长度：${checksum.toString()} 总长度：${i}`);
        }
        return true
        // } 
    }
    isValidHexString(str) {
        const hexRegex = /^0x[0-9a-fA-F]+$|^0X[0-9a-fA-F]+$|^[0-9a-fA-F]+$/;
        return hexRegex.test(str);
    }
    hexStringToByteArray(hexString) {
        if (!hexString) {
            return [];
        }

        // 转为大写并移除可能的空格
        const cleaned = hexString.toUpperCase().replace(/\s/g, '');
        const length = cleaned.length / 2;
        const byteArray = [];

        for (let i = 0; i < length; i++) {
            // 每次取两个字符作为一个字节
            const start = i * 2;
            const end = start + 2;
            const hexPair = cleaned.substring(start, end);

            // 将十六进制对转换为十进制数值（0-255）
            const byteValue = parseInt(hexPair, 16);

            // 验证数值有效性
            if (isNaN(byteValue) || byteValue < 0 || byteValue > 255) {
                throw new Error(`无效的十六进制值: ${hexPair}`);
            }

            byteArray.push(byteValue);
        }

        return byteArray;
    }
    programmeLength(data, offset) {
        console.log("BFA length",data.length,offset);
        
        return Math.min(this.sendSize - 4, data.length - offset)
    }
    programmeCommand(addr, data, offset) {
        let otaData = []
        otaData.push(this.command & 0xFF)
        otaData.push((this.sendSize - 4) & 0xFF)
        const addrDivided = Math.floor(addr / this.addMultiple);
        otaData.push(addrDivided & 0xFF);                  // 低8位
        otaData.push((addrDivided >> 8) & 0xFF);           // 高8位
        let len = Math.min(this.sendSize - 4, data.length - offset)
        for (let i = 0; i < len; i++){
            otaData.push(data[offset + i])
        }
        if  (otaData.length < this.sendSize + 1) {
            const fillCount = this.sendSize - otaData.length;
            for (let i = 0; i < fillCount; i++) {
                otaData.push(0)
            }
        }
        return otaData
    }

    eraseCommand(blockSize) {
        // 计算擦除块数量（v1.2 版本的计算方式）
        // const blockSize = this.kBleManager.bootInfoModel.blockSize;
        const nBlocks = ((this.totalLen+(blockSize-1))/blockSize)
        
        // 初始化命令数据数组
        const otaData = [];
        
        // 填充命令数据（与Swift代码逻辑对应）
        otaData.push(0x81);  // 命令标识
        otaData.push(0x00);  // 保留位
        console.log("addMultiple",this.addMultiple);
        
        // 计算并填充地址信息（分低8位和高8位）
        const addrDivided = this.minAddr / this.addMultiple;
        otaData.push(addrDivided & 0xFF);                // 地址低8位
        otaData.push((addrDivided >> 8) & 0xFF);         // 地址高8位
        
        // 填充块数量（分低8位和高8位）
        otaData.push(nBlocks & 0xFF);                    // 块数量低8位
        otaData.push((nBlocks >> 8) & 0xFF);             // 块数量高8位
        
        // Swift代码中注释掉的14个0的填充逻辑（如需启用可取消注释）
        // for (let i = 0; i < 14; i++) {
        //     otaData.push(0);
        // }
        
        return otaData;
    }

    checksumCommand() {
        // 计算地址（与Swift中addr = minAddr/addMultiple对应）
        const addr = this.minAddr / this.addMultiple;
        
        // 初始化命令数据数组
        let otaData = [];
        
        // 填充命令标识和保留位
        otaData.push(0x85);  // 命令标识
        otaData.push(0x00);  // 保留位
        
        // 填充地址信息（分低8位和高8位）
        otaData.push(addr & 0xFF);                // 地址低8位
        otaData.push((addr >> 8) & 0xFF);         // 地址高8位
        
        // 填充固件数据长度（4字节，从低到高）
        const dataLength = this.firmwareData.length;
        otaData.push(dataLength & 0xFF);                  // 长度第0字节（最低8位）
        otaData.push((dataLength >> 8) & 0xFF);           // 长度第1字节
        otaData.push((dataLength >> 16) & 0xFF);          // 长度第2字节
        otaData.push((dataLength >> 24) & 0xFF);          // 长度第3字节（最高8位）
        
        // 填充校验和（4字节，从低到高）
        const checksum = this.checksum;
        otaData.push(checksum & 0xFF);                    // 校验和第0字节（最低8位）
        otaData.push((checksum >> 8) & 0xFF);             // 校验和第1字节
        otaData.push((checksum >> 16) & 0xFF);            // 校验和第2字节
        otaData.push((checksum >> 24) & 0xFF);            // 校验和第3字节（最高8位）
        
        return otaData;
    }
    
    
    endCommand(){
        let otaData = []
        otaData.push(0x83)
        otaData.push(18)
        return otaData
    }
    
     
    getEraseCommand(block){
        const nBlocks = Math.floor((this.totalLen+(block-1))/block);
        // console.log((this.totalLen+(block-1))/block);
        const buffer = new ArrayBuffer(this.sendSize); 
        let cmd = new Uint8Array(buffer);
        cmd[0] = 0x81;
        cmd[1] = 0x00;
        cmd[2] = (this.minAddr/16) & 0xFF;
        cmd[3] = ((this.minAddr/16)>>8) & 0xFF;
        cmd[4] = nBlocks & 0xFF;
        cmd[5] = (nBlocks >>8) & 0xFF;
        return cmd;
    }
    
    getProgrammeCommand(addr,data,offset){
        const buffer = new ArrayBuffer(this.sendSize); 
        let cmd = new Uint8Array(buffer);
        cmd[0] = 0x80;
        cmd[1] = (this.sendSize-4) & 0xFF;
        cmd[2] = (Math.floor(addr/16)) & 0xFF;
        cmd[3] = ((Math.floor(addr/16))>>8) & 0xFF;
        const len=Math.min(this.sendSize-4,data.length-offset);
        for (let i = 0; i < data.length; i++){
            cmd[4+i] = data[offset + i] & 0xFF;
        }
        cmd[4+data.length] = offset & 0xFF;
        cmd[4+data.length+1] = len & 0xFF;
        return cmd;
    }

    getProgrammeLength(data,offset){
        return Math.min(this.sendSize-4,data.length-offset);
    }

    getChecksumCommand(){
        const buffer = new ArrayBuffer(this.sendSize); 
        let cmd = new Uint8Array(buffer);
        cmd[0] = 0x85;
        cmd[1] = 0;
        cmd[2] = (this.minAddr/16) & 0xFF;
        cmd[3] = ((this.minAddr/16)>>8) & 0xFF;
        cmd[4] = (this.firmwareData.length) & 0xFF;
        cmd[5] = ((this.firmwareData.length)>>8) & 0xFF;
        cmd[6] = ((this.firmwareData.length)>>16) & 0xFF;
        cmd[7] = ((this.firmwareData.length)>>24) & 0xFF;
        cmd[8] = (this.checksum) & 0xFF;
        cmd[9] = (((this.checksum)>>8) & 0xFF);
        cmd[10] = (((this.checksum)>>16) & 0xFF);
        cmd[11] = (((this.checksum)>>24) & 0xFF);
        return cmd;
    }

    getEndCommand(){
        const buffer = new ArrayBuffer(this.sendSize); 
        let cmd = new Uint8Array(buffer);
        cmd[0] = 0x83;
        cmd[1] = ((this.sendSize-2) & 0xFF);
        this.sendSize = 132;
        return cmd;
    }
}
export {
    BFirmwareParser
}