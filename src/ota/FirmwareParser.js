import { GlobalFunction } from "@/utils/GlobalFunction.js"
class FirmwareParser {
    constructor() {
        // 常量定义（与新Swift代码完全对齐）
        this.FIRMWARE_HEADER_SIZE = 32; // 头部固定32字节
        this.FIRMWARE_SIZE_LIMIT = 5000000; // 新Swift代码中的5,000,000限制

        // 解析后的数据字段（对应Swift的属性）
        this.encryptionKey = 0;
        this.fileChecksum = 0;
        this.appStorageOffset = 0;
        this.dataStorageOffset = 0;
        this.appSize = 0;
        this.dataSize = 0;
        this.originalBaudRate = 0;
        this.rapidBaudRate = 0;
        this.firmwareData = new Uint8Array(0); // 对应Swift的[UInt8]
        this.sizeWritten = 0;
        this.sizeWrittens = 0;
        this.appStartAddress = 0;
        this.AppDataCheck = 0;
        this.DeviceID = 0n;
        this.HwMajorVersion = 0;
        this.HwMinorVersion = 0;
    }

    /**
     * 加载并解析固件（对应Swift的loadFirmware方法）
     * @param {ArrayBuffer|Uint8Array} data - 固件二进制数据（支持ArrayBuffer或Uint8Array）
     * @returns {boolean} 解析是否成功
     */
    loadFirmware(data) {
        try {
            // 统一处理输入数据，无论是ArrayBuffer还是Uint8Array
            const uint8Data = data instanceof Uint8Array ? data : new Uint8Array(data);
            let offset = 0; // 读取偏移量

            // 1. 读取头部信息（使用getBigEndianU32，与Swift完全一致）
            // 每次安全地获取4字节数据并使用getBigEndianU32解析
            this.encryptionKey = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.fileChecksum = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.appStorageOffset = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.dataStorageOffset = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.appSize = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.dataSize = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.originalBaudRate = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            this.rapidBaudRate = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4));
            offset += 4;

            // 2. 检查固件总大小是否超限
            const totalSize = this.FIRMWARE_HEADER_SIZE + this.appSize + this.dataSize;
            if (totalSize > this.FIRMWARE_SIZE_LIMIT) {
                console.error(`固件大小超限（${totalSize} > ${this.FIRMWARE_SIZE_LIMIT}）`);
                return false;
            }

            // 3. 解密固件数据（逐块处理，与Swift逻辑一致）
            const blockNum = (totalSize - this.FIRMWARE_HEADER_SIZE) / 4;
            let fileChecksumTmp = this.fileChecksum;
            const decryptedData = [];

            // 打印所有解析到的头部信息
            console.log("========================");

            for (let i = 0; i < blockNum; i++) {
                // 安全地获取4字节数据并解析
                const longTmp = this.getBigEndianU32(this.getSafeSubarray(uint8Data, offset, 4)) & 0xFFFFFFFF;
                offset += 4;

                // 解密运算（XOR和校验和更新）
                const decrypted = longTmp ^ fileChecksumTmp;
                fileChecksumTmp += this.encryptionKey;
                fileChecksumTmp ^= this.encryptionKey;

                // 拆分为4个字节（与Swift的位移逻辑一致）
                decryptedData.push((decrypted >> 0) & 0xFF);
                decryptedData.push((decrypted >> 8) & 0xFF);
                decryptedData.push((decrypted >> 16) & 0xFF);
                decryptedData.push((decrypted >> 24) & 0xFF);
            }

            this.firmwareData = new Uint8Array(decryptedData);

            // 4. 校验和验证（与Swift的校验逻辑完全对齐）
            if (!this.verifyChecksum()) {
                console.error("校验和不匹配，固件可能损坏");
                return false;
            } else {
                //新增
                for (let i = 0; i < 4; i++) {
                    // 1. 计算当前tableAdd：读取28 + i*4位置的4字节整数
                    const tableAddIndexRef = { index: 28 + i * 4 };
                    let tableAdd = GlobalFunction.byteArrayToInteger(decryptedData, 4, tableAddIndexRef);
                    // 2. 减去偏移量
                    tableAdd -= this.appStorageOffset;
                    
                    
                    // 3. 校验tableAdd是否在合法范围
                    if (tableAdd < this.appSize) {
                        // // 4. 读取tableAdd位置的4字节校验值
                        const checkIndexRef = { index: tableAdd };
                        this.AppDataCheck = GlobalFunction.byteArrayToInteger(decryptedData, 4, checkIndexRef);

                        const unsignedAppDataCheck = this.AppDataCheck >>> 0; 
                        // 5. 校验值匹配（0xAA55CC33），解析设备信息
                        if (unsignedAppDataCheck == 0xAA55CC33) {
                        
                            this.DeviceID = 0;
                            for (let j = 0; j < 8; j++) {
                                // 确保索引不越界
                                if (tableAdd + 4 + j >= decryptedData.length) break;
                                const byteValue = (decryptedData[tableAdd + 4 + j] & 0xFF);
                                this.DeviceID |= byteValue << (8 * j);
                            }

                            const majorIndexRef = { index: tableAdd + 12 };
                            this.HwMajorVersion = GlobalFunction.byteArrayToInteger(decryptedData, 1, majorIndexRef);

                            const minorIndexRef = { index: tableAdd + 13 };
                            this.HwMinorVersion = GlobalFunction.byteArrayToInteger(decryptedData, 1, minorIndexRef);

                            // 找到目标数据，跳出循环
                            break;
                        }
                    }
                }
            }
                // 5. 清除应用标识
                return this.clearAppFlag();

            } catch (error) {
                console.error("固件解析失败：", error);
                return false;
            }
        }

    /**
     * 安全地获取子数组，确保返回的数组长度正确
     * @param {Uint8Array} data - 源数组
     * @param {number} offset - 起始偏移量
     * @param {number} length - 需要的长度
     * @returns {Uint8Array} 子数组
     */
    getSafeSubarray(data, offset, length) {
            // 检查是否有足够的空间
            if (offset + length > data.length) {
                throw new Error(`无法获取子数组：偏移量${offset} + 长度${length} 超过数据总长度${data.length}`);
            }
            return data.subarray(offset, offset + length);
        }

        /**
         * 校验和验证（对应Swift的checksum计算）
         * @returns {boolean} 校验是否通过
         */
        verifyChecksum() {
            let checksum = 0;
            const blockNum2 = this.firmwareData.length / 4; // 与Swift一致

            for (let i = 0; i < blockNum2; i++) {
                // 使用安全方法获取子数组并解析
                const dataBlock = this.getSafeSubarray(this.firmwareData, i * 4, 4);
                const longTmp = this.getBigEndianU32(dataBlock);

                checksum += longTmp;
            }

            // 只比较低32位（与Swift一致）
            return (checksum & 0xFFFFFFFF) === (this.fileChecksum & 0xFFFFFFFF);
        }

        /**
         * 清除应用标识（核心调整：对应新Swift的clearAppFlag逻辑）
         * @returns {boolean} 操作是否成功
         */
        clearAppFlag() {
            // 校验固件数据长度是否足够
            if (this.firmwareData.length < this.FIRMWARE_HEADER_SIZE) {
                console.error("固件数据长度不足，无法清除应用标识");
                return false;
            }

            let targetOffset = -1;
            // 循环检查i=0到3的4个可能偏移
            for (let i = 0; i <= 3; i++) {
                // 计算当前i对应的偏移
                const currentOffset = this.getDataOffset(i);

                // 找到第一个小于appSize的有效偏移
                if (currentOffset < this.appSize) {
                    targetOffset = currentOffset;
                    break;
                }

                // 如果到最后一个i仍无效，返回失败
                if (i === 3 && targetOffset === -1) {
                    console.error("未找到有效偏移（所有偏移均大于appSize）");
                    return false;
                }
            }

            // 修改目标偏移的4个字节为0xFF
            if (targetOffset !== -1 && targetOffset + 3 < this.firmwareData.length) {
                this.firmwareData[targetOffset] = 0xFF;
                this.firmwareData[targetOffset + 1] = 0xFF;
                this.firmwareData[targetOffset + 2] = 0xFF;
                this.firmwareData[targetOffset + 3] = 0xFF;
                return true;
            }

            return false;
        }

        /**
         * 计算指定i对应的偏移
         * @param {number} i - 索引（0-3）
         * @returns {number} 计算后的偏移值
         */
        getDataOffset(i) {
            // 计算当前i对应的地址（0x1C + 4*i 为基地址）
            const baseAddr = 0x1C + 4 * i;

            // 使用安全方法获取子数组并解析地址
            const addressBytes = this.getSafeSubarray(this.firmwareData, baseAddr, 4);
            let flagAddress = this.getBigEndianU32(addressBytes);

            flagAddress &= 0xFFFFFFFF;

            // 与appStorageOffset计算偏移
            return flagAddress - this.appStorageOffset;
        }


        /**
         * 按大端序解析4字节数据为32位无符号整数（与Swift对应方法完全一致）
         * @param {Uint8Array} data - 包含4个字节的Uint8Array
         * @returns {number} 解析后的32位无符号整数
         */
        getBigEndianU32(data) {
            // 确保输入是Uint8Array且长度为4
            if (!(data instanceof Uint8Array) || data.length !== 4) {
                throw new Error(`getBigEndianU32需要4字节的Uint8Array，实际收到${data instanceof Uint8Array ? data.length : '非Uint8Array'}字节`);
            }

            let ret = 0;
            // 按大端序组合字节（高位字节在前）
            ret |= (data[0] & 0xFF) << 0;
            ret |= (data[1] & 0xFF) << 8;
            ret |= (data[2] & 0xFF) << 16;
            ret |= (data[3] & 0xFF) << 24;

            // 确保结果是无符号整数
            return ret >>> 0;
        }
    }

export { FirmwareParser };
