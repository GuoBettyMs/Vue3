export class Cmd {
    bleBool = true

    // 设备信息
    get INFO_DATA()  {
        return  new Uint8Array(this.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xE0, 0x00]));
    }
    get SEARCH_DATA() {
        return new Uint8Array(this.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xC4, 0x00]));
    }
    // 跳转到boot状态的数据
    get BOOT_DATA()  {
        return this.bleBool ? [0x12,0xF0, 0xAC] :  new Uint8Array(this.processHexArray([0x00, 0xAA, 0x12, 0x02, 0xF0, 0xAC, 0x00]));
    }
    // 重启设备的数据
    get REBOOT_DATA() {
        return this.bleBool ? [0x12,0xFC, 0xCA] :  new Uint8Array(this.processHexArray([0x00, 0xAA, 0x12, 0x02, 0xFC, 0xCA, 0x00]));
    }

    eraseAppCmd(appStartAddress, size) {

        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);//
        }else{
            cmd.push(0x00);//总长度
            cmd.push(0xAA);//固件起始位置
            cmd.push(0x12);//
            cmd.push(0x0A);//有效长度
        }
        cmd.push(0xF2);
        cmd.push(0x00);

        cmd.push(appStartAddress & 0xFF);
        cmd.push((appStartAddress >> 8) & 0xFF);
        cmd.push((appStartAddress >> 16) & 0xFF);
        cmd.push((appStartAddress >> 24) & 0xFF);

        cmd.push(size & 0xFF);
        cmd.push((size >> 8) & 0xFF);
        cmd.push((size >> 16) & 0xFF);
        cmd.push((size >> 24) & 0xFF);

        if(!this.bleBool){
            cmd.push(0x00);//除前两位外的校验和
            cmd = this.add0xAA(cmd);
            return new Uint8Array(this.processHexArray(cmd));
        }
        return cmd
    }


    writeAppDataCmd(parsedFirmware, writeBit) {

        const data = this.writeAppData(writeBit, parsedFirmware);
        const appStartAddress = parsedFirmware.appStorageOffset + writeBit;

        let cmd = [];
        let lengthD = data.length + 6;
        if(this.bleBool){
            // cmd.push(0x12);//
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        
        cmd.push(0xF4);
        cmd.push(0x00);

        cmd.push(appStartAddress & 0xFF);
        cmd.push((appStartAddress >> 8) & 0xFF);
        cmd.push((appStartAddress >> 16) & 0xFF);
        cmd.push((appStartAddress >> 24) & 0xFF);

        cmd.push(...data);

        if(!this.bleBool){
            cmd.push(0x00);//除前两位外的校验和
            cmd = this.add0xAA(cmd);
            return new Uint8Array(this.processHexArray(cmd));
        }
        
        return cmd
    }

    checksumAppCmd(parsedFirmware) {

        // parsedFirmware

        const firmwareDataBlockNum = parsedFirmware.appSize / 4;

        let checksum = 0n; // 使用BigInt避免精度丢失
        const firmwareData = parsedFirmware.firmwareData;
        for (let i = 0; i < firmwareDataBlockNum; i++) {
            let longTmp = 0n;
            let tmp;

            // 按Swift逻辑的字节序拼接（注意索引对应关系）
            // 对应Swift: [i*4+3] -> [i*4+2] -> [i*4+1] -> [i*4+0]
            tmp = BigInt(firmwareData[i * 4 + 3] & 0xFF);
            longTmp = tmp;
            longTmp <<= 8n;

            tmp = BigInt(firmwareData[i * 4 + 2] & 0xFF);
            longTmp += tmp;
            longTmp <<= 8n;

            tmp = BigInt(firmwareData[i * 4 + 1] & 0xFF);
            longTmp += tmp;
            longTmp <<= 8n;

            tmp = BigInt(firmwareData[i * 4 + 0] & 0xFF);
            longTmp += tmp;

            checksum += longTmp;
        }

        let appChecksum = Number(checksum & 0xFFFFFFFFn);
        let size = parsedFirmware.appSize;
        let appStorageOffset = parsedFirmware.appStorageOffset;

        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);//
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(0x0F);
        }
        
        cmd.push(0xF6);
        cmd.push(0x35);
        cmd.push(0x00);

        cmd.push(appStorageOffset & 0xFF);
        cmd.push((appStorageOffset >> 8) & 0xFF);
        cmd.push((appStorageOffset >> 16) & 0xFF);
        cmd.push((appStorageOffset >> 24) & 0xFF);

        cmd.push(size & 0xFF);
        cmd.push((size >> 8) & 0xFF);
        cmd.push((size >> 16) & 0xFF);
        cmd.push((size >> 24) & 0xFF);

        cmd.push(appChecksum & 0xFF);
        cmd.push((appChecksum >> 8) & 0xFF);
        cmd.push((appChecksum >> 16) & 0xFF);
        cmd.push((appChecksum >> 24) & 0xFF);

        if(!this.bleBool){
            cmd.push(0x00);//除前两位外的校验和
            cmd = this.add0xAA(cmd);
            return new Uint8Array(this.processHexArray(cmd));
        }
        return cmd
    }


    writeDataCmd(parsedFirmware, writeBit) {
        let cmd = []
        // 清空写入字节数组
        const writeByte = this.writeAppData(writeBit + parsedFirmware.appSize, parsedFirmware);
        let lengthD = writeByte.length + 29

        // 构建发送数据数组
        let wData = this.bleBool ? [0x20, 0x05, 0x00, 0x00, 0x00] : [0x00, 0xAA, 0x12,lengthD, 0x20, 0x05, 0x00, 0x00, 0x00];

        // 添加dataStorageOffset + sizeWritten（4字节，小端序）
        const address = parsedFirmware.dataStorageOffset + writeBit;
        wData.push(
            address & 0xFF,
            (address >> 8) & 0xFF,
            (address >> 16) & 0xFF,
            (address >> 24) & 0xFF
        );

        // 添加writeByte的长度（4字节，小端序）
        const length = writeByte.length;
        wData.push(
            length & 0xFF,
            (length >> 8) & 0xFF,
            (length >> 16) & 0xFF,
            (length >> 24) & 0xFF
        );

        // 添加16个0填充
        for (let i = 0; i < 16; i++) {
            wData.push(0x00);
        }

        wData.push(...writeByte);


                // 添加0xAA处理
        
        if(!this.bleBool){
            wData.push(0x00); // 结尾的0
            cmd = this.add0xAA(wData);
            return new Uint8Array(this.processHexArray(cmd));
        }
        // console.log(wData);
        
        return wData

    }


    checksumDataCmd(parsedFirmware) {
        let cmd = []
        // 计算校验和
        let checksum = 0n; // 使用BigInt避免精度丢失
        for (let i = 0; i < parsedFirmware.dataSize; i++) {
            // 获取数据存储区域的字节（跳过appSize长度的应用数据）
            const index = parsedFirmware.appSize + i;
            const tmp = parsedFirmware.firmwareData[index] & 0xFF;
            checksum += BigInt(tmp);
        }

        // 构建验证数据数组
        let verifyData = this.bleBool ? [ 0x12,0x20, 0x06, 0x00, 0x00, 0x00] : [0x00, 0xAA, 0x12, 0x11, 0x20, 0x06, 0x00, 0x00, 0x00];

        // 添加dataStorageOffset（4字节，小端序）
        verifyData.push(
            parsedFirmware.dataStorageOffset & 0xFF,
            (parsedFirmware.dataStorageOffset >> 8) & 0xFF,
            (parsedFirmware.dataStorageOffset >> 16) & 0xFF,
            (parsedFirmware.dataStorageOffset >> 24) & 0xFF
        );

        // 添加dataSize（4字节，小端序）
        verifyData.push(
            parsedFirmware.dataSize & 0xFF,
            (parsedFirmware.dataSize >> 8) & 0xFF,
            (parsedFirmware.dataSize >> 16) & 0xFF,
            (parsedFirmware.dataSize >> 24) & 0xFF
        );

        // 添加checksum（取低4字节，小端序）
        const checksum32 = Number(checksum & 0xFFFFFFFFn); // 截断为32位
        verifyData.push(
            checksum32 & 0xFF,
            (checksum32 >> 8) & 0xFF,
            (checksum32 >> 16) & 0xFF,
            (checksum32 >> 24) & 0xFF
        );

        if(!this.bleBool){
            verifyData.push(0x00); // 结尾的0
            cmd = this.add0xAA(verifyData);
            return new Uint8Array(this.processHexArray(cmd));
        }
        return verifyData
    }



    writeAppData(writeBit, parsedFirmware) {
        let data = [];
        if (writeBit + 128 < parsedFirmware.firmwareData.length) {
            data = parsedFirmware.firmwareData.slice(writeBit, writeBit + 128);
        } else {
            let l = parsedFirmware.firmwareData.length - writeBit;
            data = parsedFirmware.firmwareData.slice(writeBit, writeBit + l);
        }
        return data;
    }

parseStatAddress(values,index) {
    // 首先过滤连续的0xAA（只保留第一个）
    const filteredValues = values;
    // let prevIsAA = false;
    
    // for (const value of values) {
    //     const currentIsAA = value === 0xAA;
    //     // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
    //     if (!(currentIsAA && prevIsAA)) {
    //         filteredValues.push(value);
    //     }
    //     prevIsAA = currentIsAA;
    // }
    
    
    // 检查过滤后的数组长度是否足够（至少需要9个元素）
    if (index == 4 && filteredValues.length < 9) {
        console.error("过滤后的数据长度不足，无法解析statAddress");
        return 0;
    }

    // 从过滤后的数组中解析statAddress（索引6-9）
    let statAddress = 0;
    statAddress = filteredValues[ index + 2];                 // 第6字节：低8位
    statAddress |= filteredValues[index + 3] << 8;           // 第7字节：中8位
    statAddress |= filteredValues[index + 4] << 16;          // 第8字节：高8位
    statAddress |= filteredValues[index + 5] << 24;          // 第9字节：最高8位
    // 确保结果为无符号32位整数
    return statAddress >>> 0;
}



processHexArray(arr) {
    // 确保输入是一个数组
    if (!Array.isArray(arr)) {
        throw new Error('输入必须是一个数组');
    }

    // 验证数组元素是否为有效的16进制值
    for (let i = 0; i < arr.length; i++) {
        if (typeof arr[i] === 'string') {
            // 检查字符串是否为有效的16进制格式
            if (!/^0x[0-9A-Fa-f]+$/.test(arr[i])) {
                throw new Error(`索引 ${i} 的元素不是有效的16进制值: ${arr[i]}`);
            }
        } else if (typeof arr[i] !== 'number') {
            throw new Error(`索引 ${i} 的元素不是有效的16进制值: ${arr[i]}`);
        }
    }

    // 创建原数组的副本，避免修改原数组
    const processedArr = [...arr];

    // 计算除第一位外的元素数量（不包含第一位）
    const lengthWithoutFirst = processedArr.length - 1;
    // 将第一位设置为其余元素的长度（以16进制表示）
    processedArr[0] = lengthWithoutFirst & 0xFF;

    // 计算从第二位到倒数第二位元素的总和（连续0xAA只算一次）
    let sum = 0;
    if (processedArr.length >= 4) {
        let prevIsAA = false; // 标记前一个元素是否为0xAA
        for (let i = 2; i < processedArr.length - 1; i++) {
            // 将16进制值转换为10进制进行计算
            const value = typeof processedArr[i] === 'string'
                ? parseInt(processedArr[i], 16)
                : processedArr[i];

            if (!isNaN(value)) {
                // 检查当前值是否为0xAA
                const currentIsAA = value === 0xAA;

                if (currentIsAA && prevIsAA) {
                    // 如果当前是0xAA且前一个也是0xAA，则跳过不计算
                    prevIsAA = false; // 重置前一个标记
                    continue;
                }else {
                    sum += value;
                    prevIsAA = currentIsAA;
                }  
                
                // // 更新前一个元素是否为0xAA的标记
                
            }
        }
    }

    // 将总和转换为16进制字符串并设置为最后一位
    processedArr[processedArr.length - 1] = sum & 0xFF;

    if(processedArr[processedArr.length - 1] === 0xAA) {
       processedArr.push(0xAA);
        processedArr[0] = (processedArr[0] + 1) & 0xFF;

    }

    const hexData = Array.from(processedArr)
                        .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
                        .join(', ');

    //this.log(`数据 : [${hexData}]...`, "info");


    return processedArr;
}


     add0xAA(data) {

        let wData = [];
        for (let i = 0; i < data.length; i++) {
            wData.push(data[i]);
            if (data[i] === 0xAA && i > 5) {
                wData.push(0xAA);
            }
        }
        return wData;

     }


    
        // 日志输出
    log(message, type = "normal") {
        if (this.onLog) {
            this.onLog(message, type);
        } else {
            console.log(`[${type}] ${message}`);
        }
    }
}