export class GlobalFunction {
    static processHexArray(arr) {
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
                    } else {
                        sum += value;
                        prevIsAA = currentIsAA;
                    }

                    // // 更新前一个元素是否为0xAA的标记

                }
            }
        }

        // 将总和转换为16进制字符串并设置为最后一位
        processedArr[processedArr.length - 1] = sum & 0xFF;

        if (processedArr[processedArr.length - 1] === 0xAA) {
            processedArr.push(0xAA);
            processedArr[0] = (processedArr[0] + 1) & 0xFF;

        }

        const hexData = Array.from(processedArr)
            .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
            .join(', ');

        // console.log(`数据 : [${hexData}]...`, "info");
        // console.log(processedArr);


        return processedArr;
    }
    // 字节数组转字符串
    static bytesToString(byteArray) {
        try {
            const filtered = byteArray.filter(byte => byte > 0x00 && byte <= 0x7F);
            if (filtered.length === 0) return '';

            const decoder = new TextDecoder('utf-8');
            let result = decoder.decode(new Uint8Array(filtered));
            result = result.trimEnd();
            return result;
        } catch (e) {
            console.error("字节转字符串失败：", e);
            return `解析错误: ${e.message}`;
        }
    }
    static checkElement(values) {
        // 首先过滤连续的0xAA（只保留第一个）
        const filteredValues = [];
        let prevIsAA = false;

        for (const value of values) {
            const currentIsAA = value === 0xAA;
            // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
            if (!(currentIsAA && prevIsAA)) {
                filteredValues.push(value);
            }
            prevIsAA = currentIsAA;
        }

        return filteredValues
    }
    static add0xAA(data) {

        let wData = [];
        for (let i = 0; i < data.length; i++) {
            wData.push(data[i]);
            if (data[i] === 0xAA && i > 5) {
                wData.push(0xAA);
            }
        }
        return wData;

    }

    static secondsToHoursMinutesSeconds(seconds, index) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainingSeconds = seconds % 60;

        // 格式化每个部分为两位数
        const formattedHours = String(hours).padStart(index, '0');
        const formattedMinutes = String(minutes).padStart(2, '0');
        const formattedSeconds = String(remainingSeconds).padStart(2, '0');

        return `${formattedHours}:${formattedMinutes}:${formattedSeconds}`;
    }
    static isNewerVersion(newVersion, oldVersion) {
        const newParts = newVersion.split('.').map(Number);
        const oldParts = oldVersion.split('.').map(Number);
        const maxLength = Math.max(newParts.length, oldParts.length);

        for (let i = 0; i < maxLength; i++) {
            const newPart = newParts[i] || 0;
            const oldPart = oldParts[i] || 0;

            if (newPart > oldPart) return true;
            if (newPart < oldPart) return false;
        }

        return false;
    }
    static generateRandomUint8Array() {
        const array = [];

        for (let i = 0; i < 16; i++) {
            array[i] = Math.floor(Math.random() * 256); // 生成一个随机的8位无符号整数（0 到 255 之间）
        }

        return array;
    }
    static byteArrayToInteger(cmd, length, indexRef) {
        let result = 0;
    
        // 边界校验：数组不存在/长度非法（仅支持1-4字节），返回0
        if (!cmd || !Array.isArray(cmd) && !(cmd instanceof Uint8Array) || length <= 0 || length > 8) {
            return 0;
        }
    
        // 确保索引在合法范围内（避免越界）
        const currentIndex = indexRef.index;
        if (currentIndex < 0 || currentIndex + length > cmd.length) {
            return 0;
        }
    
        // 核心逻辑：低位字节放低地址（小端序），逐字节拼接
        for (let i = 0; i < length; i++) {
            // 获取当前字节（确保是0-255的无符号值）
            const byteValue = cmd[currentIndex + i] & 0xFF;
            // 左移 8*i 位（和 Swift 逻辑一致），并通过 |= 拼接
            result |= byteValue << (8 * i);
            // 自增索引（模拟 inout）
            indexRef.index++;
        }
    
        return result;
    }
    
}