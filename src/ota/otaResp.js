import { BleConnection } from '@/utils/constant.js'
import { Cmd } from '@/deviceManager/Cmd.js'

export const STATE = {
    CONNECT: 'connect',
    BOOT: 'boot',
    UPGRADE: 'upgrade',
    BOOTINFO: 'bootinfo',
    ERASE: 'erase',
    WRITE: 'write',
    VERIFY: 'verify',
    REBOOT: 'reboot',
    SUCCESS: 'success',
    END: "end",
};

class OtaResp {
    boot = false
    percentage = 0
    cmd = new Cmd();

    isBleUpdate = false
    updateProgressBle = STATE.CONNECT;
    updateToRun = false;
    updateToTime = 1000;
    startTime = 0;
    offset = 0;
    reconnect = false;

    constructor(context,bool){

        this.upContext = context;
        this.writeBit = 0
        this.cmd.bleBool = bool
        
    }
    
    otaParse(datas,manager,addressId){
        let values = []
        if(addressId == 4){
            let prevIsAA = false;
            for (const value of datas) {
                const currentIsAA = value === 0xAA;
                // 如果当前是0xAA且前一个也是0xAA，则跳过当前值
                if (!(currentIsAA && prevIsAA)) {
                    values.push(value);
                }
                prevIsAA = currentIsAA;
            }
        }else{
            values = datas
        }
        
        // console.log(values);
        
        try{
            if((addressId == 4 && values.length > 4) || addressId == 1){
                switch(values[addressId]){
                    case 0xF1:
                        if (values[addressId + 1] === 0) {
                            this.upContext.ota.value = true;
                            this.upContext.alertInfo.value.message = "updating"//更新中...
                            console.log("boot状态");

                            // hidManager.disconnect();
                            // 给设备一些时间重启
                            setTimeout(async () => {
                                // if (!hidManager.isConnected()) {
                                if (!this.isBleUpdate) {
                                    if (!this.boot) {
                                        manager.sendData(this.cmd.eraseAppCmd(this.upContext.parsedFirmware.value.appStorageOffset, this.upContext.parsedFirmware.value.appSize))
                                    } else {
                                        manager.sendData(this.cmd.eraseAppCmd(this.upContext.parsedFirmware.value.appStorageOffset, this.upContext.parsedFirmware.value.appSize))
                                        
                                    }
                                } else {
                                    this.updateProgressBle = STATE.BOOT;
                                    manager.mainManager.isClear = false;
                                    this.otaBleParse(manager);
                                }
                            }, 4000);

                        }
                        break;
                    case 0xF3:
                        if (values[addressId + 1] === 0) {

                            manager.sendDataArray(this.cmd.writeAppDataCmd(this.upContext.parsedFirmware.value, this.writeBit))
                            // 更新进度条
                            this.upContext.updateProgressBar(this.writeBit, this.upContext.parsedFirmware.value.firmwareData.length);
                        } else {
                            this.handleErrorEvent(manager)

                        }
                        break;
                    case 0xF5:
                        if (values[addressId + 6] === 0) {

                            const statAddress = this.cmd.parseStatAddress(values,addressId);
                            if (statAddress === this.upContext.parsedFirmware.value.appStorageOffset + this.writeBit) {
                                this.writeBit += 128;
                                if (this.writeBit >= this.upContext.parsedFirmware.value.appSize) {
                                    
                                    manager.sendData(this.cmd.checksumAppCmd(this.upContext.parsedFirmware.value))
                                    this.upContext.updateProgressBar(this.writeBit, this.upContext.parsedFirmware.value.firmwareData.length);
                                } else {
                                    manager.sendDataArray(this.cmd.writeAppDataCmd(this.upContext.parsedFirmware.value, this.writeBit))
                                    this.upContext.updateProgressBar(this.writeBit, this.upContext.parsedFirmware.value.firmwareData.length);
                                }
                            }
                        } else if (values[addressId + 6] === 0x01) {

                            manager.mainManager.sendDataInChunks()

                        } else {
                            this.handleErrorEvent(manager)
                        }

                        break;
                    case 0xF7:
                        if (values[addressId + 1] === 0) {

                            if (this.upContext.parsedFirmware.value.dataSize !== 0) {
                                this.writeBit = 0
                                
                                manager.sendDataArray(this.cmd.writeDataCmd(this.upContext.parsedFirmware.value, this.writeBit))
                            } else {
                                manager.sendData(this.cmd.REBOOT_DATA)
                            }
                        } else {
                            this.handleErrorEvent(manager)
                        }
                        break;
                        case 0x20:
                            // console.log("0x20",values);
                                                        
                            if (values[addressId + 1] == 0x04) {
                                if (this.writeBit >= this.upContext.parsedFirmware.value.dataSize) {
                                    manager.sendData(this.cmd.checksumDataCmd(this.upContext.parsedFirmware.value))
                                    this.upContext.updateProgressBar(this.upContext.parsedFirmware.value.firmwareData.length, this.upContext.parsedFirmware.value.firmwareData.length);
                                } else {
                                    // hidManager.sendDataInChunks();
                                    manager.mainManager.sendDataInChunks()
                                    
                                }
                            }else if(values[addressId + 1] === 0x05){
                                this.writeBit += 128;
                                if (this.writeBit >= this.upContext.parsedFirmware.value.dataSize) {
                                        manager.sendData(this.cmd.checksumDataCmd(this.upContext.parsedFirmware.value))
                                        this.upContext.updateProgressBar(this.upContext.parsedFirmware.value.firmwareData.length, this.upContext.parsedFirmware.value.firmwareData.length);
                                    } else {
                                        
                                        manager.sendDataArray(this.cmd.writeDataCmd(this.upContext.parsedFirmware.value, this.writeBit))
                                        this.upContext.updateProgressBar(this.writeBit + this.upContext.parsedFirmware.value.appSize, this.upContext.parsedFirmware.value.firmwareData.length);
                                    }

                            }else if(values[addressId + 1] === 0x06){
                                manager.sendData(this.cmd.REBOOT_DATA)
                            }else if (values[addressId + 1] === 0x86){
                                this.handleErrorEvent(manager)
                            }else {
                                this.handleErrorEvent(manager)
                            }
                            break
                    case 0xFD:

                        // 调用重新连接函数
                        try {
                            this.upContext.alertInfo.value={
                                
                                message:"updateComplete"
                            }
                            this.upContext.resetParams()
                            setTimeout(async () => {
                                this.upContext.showModal.value = false
                                this.upContext.sendPacketData()
                                // manager.mainManager.autoConnect = true
                                // await manager.disconnect()
                                // this.resetParams()
                            }, 2000);
                            
                            
                        } catch (reason) {
                            this.upContext.connextBool.value = false
                            this.upContext.resetParams()
                        }
                        

                        // this.boot = false;

                        // this.writeBit = 0;
                        // this.upContext.currentDeviceInfo.value.deviceState = BleConnection.Connect
                        // this.upContext.ota.value = false;
                        // this.upContext.updateBool.value = 0;
                        // this.upContext.resetProgressBar(); // 完成后重置进度条
                        break;
                    default:
                        console.log(`未知数据类型: ${values[4].toString(16)}`, "info");
                        break;
                }
            }
        }catch(e){
            console.log("固件解析错误",e);
            
        }
    }

    async handleErrorEvent(manager){
        try {
            this.upContext.updateBool.value = 2
            manager.mainManager.autoConnect = true
            const success = await manager.startReconnect()
            this.upContext.updateBool.value = 3
            this.upContext.currentDeviceInfo.value.deviceState = BleConnection.Ota
        } catch (reason) {
            this.upContext.connextBool.value = false
            this.upContext.resetParams()
        }
    }


    otaBleParse(manager) {
        if (!this.updateToRun) {
            this.updateToRun = true;
            this.updateProgress(manager);
        }
    }

    updateProgress(manager) {
        setTimeout(async () => {
            switch (this.updateProgressBle) {
                case STATE.BOOT:
                    manager.mainManager.bootInfoModel.clear();
                    await manager.mainManager.connectBle();
                    if (manager.mainManager.currentDevice.characteristicFEE1 != "") {
                        this.updateProgressBle = STATE.UPGRADE;
                        this.updateToTime = 400;
                    }
                    break;
                case STATE.UPGRADE:
                    await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, [0x84, 18]);
                    if (manager.mainManager.bootInfoModel.blockSize > 100) {
                        this.updateProgressBle = STATE.BOOTINFO;
                    }
                    break;
                case STATE.BOOTINFO:
                    this.upContext.alertInfo.value = {
                        title: "updateFirmware",//更新固件
                        message: "updating"//更新中
                    };
                    var value = this.upContext.parsedFirmware.value.getEraseCommand(manager.mainManager.bootInfoModel.blockSize);
                    await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, value);
                    this.updateProgressBle = STATE.ERASE;
                    this.updateToTime = 1000;
                    break;
                case STATE.ERASE:
                    if (manager.mainManager.otaStatus) {
                        this.updateProgressBle = STATE.WRITE;
                        this.updateToTime = 100;
                    }
                    break;
                case STATE.WRITE:
                    let programmeLength = this.upContext.parsedFirmware.value.getProgrammeLength(this.upContext.parsedFirmware.value.firmwareData, this.offset);
                    if (manager.mainManager.otaStatus) {
                        this.startTime = Math.floor(Date.now() / 1000);
                        if (this.offset <= this.upContext.parsedFirmware.value.firmwareData.length) {
                            let value = this.upContext.parsedFirmware.value.getProgrammeCommand(this.offset + this.upContext.parsedFirmware.value.minAddr, this.upContext.parsedFirmware.value.firmwareData, this.offset);
                            if (this.offset == this.upContext.parsedFirmware.value.firmwareData.length) {
                                this.offset += 100;
                            } else {
                                manager.mainManager.otaStatus = false;
                                this.offset += programmeLength;
                                await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, value);
                            }
                            this.percentage = this.offset * 100 / this.upContext.parsedFirmware.value.firmwareData.length;
                            // console.log("percentage", this.percentage);
                            this.upContext.updateProgressBar(this.offset, this.upContext.parsedFirmware.value.firmwareData.length);
                            if (this.percentage < 100) {
                                this.startTime = Math.floor(Date.now() / 1000);
                            }
                        } else {
                            this.startTime = Math.floor(Date.now() / 1000);
                            this.updateProgressBle = STATE.VERIFY;
                        }
                    } else {
                        if (Math.floor(Date.now() / 1000) - this.startTime > 2) {
                            this.offset -= programmeLength;
                            manager.mainManager.otaStatus = true;
                        }
                    }
                    break;
                case STATE.VERIFY:
                    var value = this.upContext.parsedFirmware.value.getChecksumCommand();
                    await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, value);
                    this.updateProgressBle = STATE.REBOOT;
                    manager.mainManager.otaStatus = false;
                    this.updateToTime = 1000;
                    break;
                case STATE.REBOOT:
                    if (manager.mainManager.otaStatus) {
                        var value = this.upContext.parsedFirmware.value.getEndCommand();
                        await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, value);
                        this.updateProgressBle = STATE.SUCCESS;
                    } else {
                        var value = this.upContext.parsedFirmware.value.getChecksumCommand();
                        await manager.mainManager.sendBLECharacteristicValue(manager.mainManager.currentDevice.characteristicFEE1, value);
                    }
                    break;
                case STATE.SUCCESS:
                    this.updateToRun = false;
                    this.updateProgressBle = STATE.END;
                    try {
                        this.upContext.alertInfo.value = {
                            message: "updateComplete"
                        }
                        this.upContext.resetParams()
                        if(!this.reconnect){
                            setTimeout(async() => {
                                this.reconnect = true;
                                await manager.mainManager.connectBle();
                            }, 2500);
                        }
                    } catch (reason) {
                        this.upContext.connextBool.value = false
                        this.upContext.resetParams()
                    }
                    break;
                case STATE.END:
                    // this.updateProgressBle = STATE.CONNECT;
                    break;
            }
            if (this.updateProgressBle != STATE.END) {
                setTimeout(() => { 
                    this.updateProgress(manager);
                    // console.log(this.updateProgressBle);
                 }, this.updateToTime);
            }
        }, 0);
    }


    // resetParams(){
    //     this.boot = false;
    //     this.writeBit = 0;
    //     this.upContext.currentDeviceInfo.value.deviceState = BleConnection.Connect
    //     this.upContext.ota.value = false;
    //     this.upContext.updateBool.value = 0;
    //     this.upContext.resetProgressBar();
    // }
    async bleParse(values,manager){
        if(this.upContext.currentDeviceInfo.value.deviceState == BleConnection.Ota && manager.currentDevice.isConnection){
            this.manager.bootInfoModel.clear()
            let res = await manager.currentDevice.characteristicFEE1.readValue()
            manager.handleCharacteristicFEE1(new Uint8Array(res.buffer))

            if (manager.bootInfoModel.offset > 100 && this.upContext.parsedFirmware.value != null) {
                await manager.sendBLECharacteristicValue(manager.currentDevice.characteristicFEE1, this.upContext.parsedFirmware.value.eraseCommand(this.kBleManager.bootInfoModel.blockSize))
                if (this.upContext.currentDeviceInfo.value.deviceState == BleConnection.Ota) {

                    let value = await manager.currentDevice.characteristicFEE1.readValue()
                    manager.handleCharacteristicFEE1(new Uint8Array(value.buffer))

                    let offset = 0
                    let programmeLength = this.upContext.parsedFirmware.value.programmeLength(this.upContext.parsedFirmware.value.firmwareData, offset)
                    if (manager.otaStatus) {
                        while (offset <= this.upContext.parsedFirmware.value.firmwareData.length) {
                            console.log(`STATE_WRITE ${offset} 总:${this.upContext.parsedFirmware.value.firmwareData.length}`);
                            let writeOTAData = this.upContext.parsedFirmware.value.programmeCommand(offset + this.upContext.parsedFirmware.value.minAddr, this.upContext.parsedFirmware.value.firmwareData, offset)
                            if (offset == this.upContext.parsedFirmware.value.firmwareData.length) {
                                offset += 100
                            } else {
                                offset += programmeLength
                                await manager.sendBLECharacteristicValue(manager.currentDevice.characteristicFEE1, writeOTAData)
                                manager.currentDevice.characteristicFEE1.readValue().then((value) => {
                                    console.log("read FEE0 VERIFY");

                                    manager.handleCharacteristicFEE1(new Uint8Array(value.buffer))
                                }).catch((error) => {
                                    console.log("读取失败");

                                })
                                // this.kBleManager.writeFEE1(writeOTAData)
                            }
                        // if (pFA != undefined) {
                        //     this.percentage = 50 + (this.offset * this.schedule / bFA.firmwareData.length)
                        // } else {
                            this.percentage = offset * 100 / this.upContext.parsedFirmware.value.firmwareData.length
                        // }

                        console.log(`percentage: ${this.percentage}`)
                        } 
                        
                        await manager.sendBLECharacteristicValue(manager.currentDevice.characteristicFEE1, this.upContext.parsedFirmware.value.checksumCommand())
                        let checkValue = await manager.currentDevice.characteristicFEE1.readValue()
                        this.kBleManager.handleCharacteristicFEE1(new Uint8Array(checkValue.buffer))
                        offset = 0
                        
                        if (manager.otaStatus) {
                            let writeOTAData = this.upContext.parsedFirmware.value.endCommand()
                            // this.kBleManager.writeFEE1(writeOTAData)
                            await manager.sendBLECharacteristicValue(manager.currentDevice.characteristicFEE1, writeOTAData)

                        }

                        
                }
                

            }
        }
    }
}
}
export{
    OtaResp
}