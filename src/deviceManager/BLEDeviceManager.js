import { BootInfoModel } from "../ota/BootInfoModel.js"
import { HardwareInfoReq } from "../ble/packet/hardwareInfoReq.js"
import { HardwareInfoResp } from "../ble/packet/305Resp/hardwareInfoResp.js"
class BLEDeviceManager {
    constructor() {
        this.device = null;
        this.reconnectInterval = null;
        this.reconnectAttempts = 0;
        this.MAX_RECONNECT_ATTEMPTS = 30;

        this.bindingArray = 0;
        this.statusBinding = 0;

        this.autoConnect = false

        this.otaStatus = false
        this.bootInfoModel = new BootInfoModel()
        this.currentDevice = {
            deviceId: "",
            serviceIdAF00: '',
            serviceIdFEE0: '',
            characteristicAF01: "",
            characteristicAF02: "",
            characteristicFEE1: "",
            isConnection: false,
            bingUUID: []
        }

        this.hardwareInfoResp = null

        // 事件回调
        this.onConnected = null;
        this.onDisconnected = null;
        this.onDataReceived = null;
        this.onLog = null;
        this.onConnecting = false;
        this.disconnectHandler = () => this.handleDisconnect();

        this.isClear = true;
    }
    // 设置事件回调
    setCallbacks(callbacks) {
        this.onConnecting = callbacks.onConnecting || false
        this.onConnected = callbacks.onConnected || null;
        this.onDisconnected = callbacks.onDisconnected || null;
        this.onDataReceived = callbacks.onDataReceived || null;
        this.onLog = callbacks.onLog || null;
    }

    //连接设备
    async connect(namePrefix) {
        try {
            console.log("连接设备...",this.device, namePrefix);
            if(this.device != null){
                await this.device.forget();
               console.log('✅ 已撤销该设备的网站授权，缓存清除成功');
            }
            

            this.device = await navigator.bluetooth.requestDevice({
                // acceptAllDevices: true,
                filters: [
                    {
                        namePrefix: namePrefix, //名字过滤,如0000MP305
                        services: [0xAF00]
                    },
                    // { 
                    //     namePrefix: "0000BL8",
                    //     services: [0xAF00] 
                    // },
                    { services: [0xFEE0] },
                ],
                optionalServices: [0xAF00, 0xFEE0]
            })
            this.currentDevice.deviceId = this.device.id
            // this.monitorAdvertisement()
            this.device.addEventListener("gattserverdisconnected", this.disconnectHandler);
            if (this.device == null) {
                if (this.onConnecting) {
                    this.onConnecting(
                        false,
                        {
                            code:8
                        }
                    );
                }
                return null;
            }
            if (this.onConnecting) {
                this.onConnecting(
                    true
                );
            }
            this.hardwareInfoResp = null
            return await this.connectBle()

        } catch (e) {
            // alert("连接出错4，蓝牙对象信息：" + JSON.stringify(navigator));
            // alert("连接出错2","navigator.bluetooth");
            // alert("")
            console.log("连接出错", e);
            if (this.onConnecting) {
                this.onConnecting(
                    false,
                    e
                );
            }
            return null;
        }
    }
    removeListener() {
        if (this.device && this.disconnectHandler) {
            this.device.removeEventListener("gattserverdisconnected", this.disconnectHandler);
            this.disconnectHandler = null; // 释放引用
        }
    }
    //广播监测
    async monitorAdvertisement() {

        this.device.addEventListener("advertisementreceived", this.handleAdvertisementReceived)
        await this.device.watchAdvertisements();
    }

    async stopAdvertisementListening() {
        // 移除事件监听（必须传入同一个函数引用）
        this.device.removeEventListener("advertisementreceived", this.handleAdvertisementReceived);
        // 停止扫描广告（关键：部分平台（如 Web Bluetooth）需要显式停止）
        if (this.device.stopAdvertisements) {
            await this.device.stopAdvertisements();
        }
    }
    async handleAdvertisementReceived(event) {
        console.log('Advertisement received.', event.name);
        if (event.name != null) {
            // 你的业务逻辑
        }
    }

    async connectBle() {
        try {
            const bleServer = await this.device.gatt.connect()
            console.log("连接成功", this.device);
            this.lastDeviceInfo = {
                productId: this.device.id,
            };


            const services = await bleServer.getPrimaryServices();
            for (let i = 0; i < services.length; i++) {
                if (services[i].uuid == "0000af00-0000-1000-8000-00805f9b34fb" || services[i].uuid == "0000fee0-0000-1000-8000-00805f9b34fb") {
                    await this.getBLEDeviceCharacteristics(services[i])
                } else {
                    console.log("service error");
                }
            }

        } catch (e) {
            console.log("连接失败", e);

        }
    }
    /**特征值 */
    async getBLEDeviceCharacteristics(service) {
        const characteristicsAll = await service.getCharacteristics();
        for (let i = 0; i < characteristicsAll.length; i++) {
            if (characteristicsAll[i].uuid == "0000af01-0000-1000-8000-00805f9b34fb"
                || characteristicsAll[i].uuid == "0000af02-0000-1000-8000-00805f9b34fb"
            ) {

                /**特征通知*/
                await characteristicsAll[i].startNotifications()
                    .then(() => {
                        console.log("设置通知成功", characteristicsAll[i].uuid);
                        characteristicsAll[i].addEventListener('characteristicvaluechanged', (event) => { this.handleCharacteristicValueChanged(event) });
                        if (characteristicsAll[i].uuid == "0000af01-0000-1000-8000-00805f9b34fb") {

                            this.currentDevice.characteristicAF01 = characteristicsAll[i]

                        } else if (characteristicsAll[i].uuid == "0000af02-0000-1000-8000-00805f9b34fb") {

                            this.currentDevice.characteristicAF02 = characteristicsAll[i]
                        }
                        if (this.currentDevice.characteristicAF01 && this.currentDevice.characteristicAF02) {
                            console.log("两个特征值已就绪");
                            //暂不发送
                            this.currentDevice.isConnection = true
                            // bindDevice()
                            // 触发连接成功回调
                            if (this.onConnected) {
                                this.onConnected({
                                    productID: this.device.id,
                                    productName: this.device.name.slice(4),
                                    //    device:
                                });
                            }
                        }

                    }).catch((e) => {
                        console.log(e);

                        console.log("通知失败");
                        this.currentDevice.isConnection = false;

                    })

            }
            if (characteristicsAll[i].uuid == "0000fee1-0000-1000-8000-00805f9b34fb") {
                this.currentDevice.characteristicFEE1 = characteristicsAll[i]
            }
        }

    }

    /**特征变化 */
    async handleCharacteristicValueChanged(event) {
        let data = event.currentTarget.value.buffer
        const dataValue = new Uint8Array(event.currentTarget.value.buffer)
        // console.log('特征值变化dataValue', dataValue);
        if (event.currentTarget.uuid == this.currentDevice.characteristicAF02.uuid) {
            if (dataValue[0] == 0x19) {
                if (dataValue[1] == 0) {
                    let hard = new HardwareInfoReq()
                    try {
                        //间隔发送，否则将写入失败
                        setTimeout(async () => {
                            await this.sendBLECharacteristicValue(this.currentDevice.characteristicAF02, hard.assemble())
                        }, 500)
                    } catch (e) {
                        console.error('Second send failed', e);
                    }
                }

            }
            if ((dataValue[0] & 0xFF) == 225) {
                this.hardwareInfoResp = new HardwareInfoResp(1)
                this.hardwareInfoResp.parse(dataValue)
            }

        }
        const now = Date.now();
        const timestamp = new Date(now).toLocaleTimeString();
        const delta = now - this.lastDataTimestamp;
        this.lastDataTimestamp = now;
        if (this.onDataReceived) {
            this.onDataReceived({
                reportId: 1,
                data: dataValue,
                timestamp,
                delta,
                addressId: (dataValue[0] == 225 || dataValue[0] == 25) ? 0 : 1
            });
        }
    }
    // 设备断开处理
    handleDisconnect() {
        console.log("断开连接");
        if(this.isClear){
            this.clearCurrentDeviceInfo()
        }
        // 触发断开连接回调
        if (this.onDisconnected && !this.autoConnect) {
            this.onDisconnected(true);
        }
    }

    async handleCharacteristicFEE1(dataValue) {
        // console.log("FEE1", dataValue);

        if (this.bootInfoModel.blockSize == 0 && dataValue[0] != 0) {
            // console.log("FEE1", dataValue.length);

            if (dataValue.length < 8) {
                return
            }

            // 解析设备类型（A/B）
            this.bootInfoModel.type = dataValue[0] === 1 ? 'B' : 'A';

            // 解析 offset（4 字节拼接，小端模式）
            this.bootInfoModel.offset = dataValue[1]
                | (dataValue[2] << 8)
                | (dataValue[3] << 16)
                | (dataValue[4] << 24);

            // 解析 blockSize（2 字节拼接，小端模式：data[5] 低 8 位，data[6] 高 8 位）
            this.bootInfoModel.blockSize = (dataValue[6] & 0xFF) * 256 + (dataValue[5] & 0xFF);

            // 解析其他属性
            this.bootInfoModel.support0x85Instruction = dataValue[7];
            this.bootInfoModel.appID = dataValue[8]; // 注意：此处需确保 data 长度 >=9，否则可能越界
        } else {
            this.otaStatus = dataValue[0] == 0
        }
    }

    /**发送数据*/
    async sendBLECharacteristicValue(characteristic, dataArray) {
        // console.log('发送特征值dataArray' + characteristic.uuid, dataArray);
        this.sendUInt8 = dataArray
        this.currentRespPack = null
        const buffer = new ArrayBuffer(dataArray.length); // 创建一个长度为1的 ArrayBuffer，用于存储待发送的数据
        const dataView = new DataView(buffer);
        // 将整数数组中的每个元素写入 ArrayBuffer
        for (let i = 0; i < dataArray.length; i++) {
            dataView.setUint8(i, dataArray[i]);
        }
        try {
            await characteristic.writeValue(dataView)
            // console.log('发送特征值成功');
            if(characteristic == this.currentDevice.characteristicFEE1){
                let res = await this.currentDevice.characteristicFEE1.readValue()
                // console.log(new Uint8Array(res.buffer));
                await this.handleCharacteristicFEE1(new Uint8Array(res.buffer));
                return;
            }
        } catch (e) {
            console.log('发送特征值失败', e, characteristic);

        }
    }

    // 添加主动断开连接方法
    async disconnect() {
        if (this.device && this.device.gatt.connected) {
            try {
                // 保存设备信息以便后续可能的重连
                this.lastDeviceInfo = {
                    // vendorId: this.device.vendorId,
                    productId: this.device.id,
                    // productName: this.device.productName
                };

                // if (this.onLog) {
                //     this.onLog(
                //         "disconnectDevice", 0
                //     );
                // }
                // 关闭设备连接
                await this.device.gatt.disconnect();
                console.log('已主动断开设备连接', "info");


                if(this.isClear){
                    // 清除当前设备引用，但保留lastDeviceInfo以便重连
                    this.clearCurrentDeviceInfo()
    
                }
                // 触发断开连接回调
                if (this.onDisconnected) {
                    this.onDisconnected();
                }

                return true;
            } catch (error) {
                // this.log(`断开连接时出错: ${error.message}`, "error");
                console.error("断开连接时出错:", error);
                return false;
            }
        }
        console.log('没有已连接的设备可断开', "info");
        return true;
    }


    startReconnecting() {
        return new Promise((resolve, reject) => {
            if (this.reconnectInterval) {
                clearTimeout(this.reconnectInterval);
                this.reconnectInterval = null;
            }

            this.reconnectAttempts = 0;
            console.log("设备断开，准备尝试自动重连一次，并在 30 秒后结束。", "info");

            // 1 秒后尝试重连一次
            setTimeout(async () => {
                this.reconnectAttempts++;

                if (this.onLog) {
                    this.onLog("reconnectDevice", 0);//正在重新连接设备
                    console.log(`正在尝试重连... (第 ${this.reconnectAttempts} 次)`, "reconnect");
                }

                try {
                    const devices = await navigator.bluetooth.getDevices();
                    const matchedDevice = devices.find(d => d.id === this.lastDeviceInfo.productId);

                    if (matchedDevice) {
                        this.device = matchedDevice;
                        await this.connectBle();

                        if (this.reconnectInterval) {
                            clearTimeout(this.reconnectInterval);
                            this.reconnectInterval = null;
                        }
                        resolve(true)

                    } else {
                        console.log(`未找到上次连接的设备。`, "warning");
                    }
                } catch (error) {
                    console.error(`重连出错:`, error);
                }

            }, 1000);

            // 30 秒后，无论如何都结束
            this.reconnectInterval = setTimeout(() => {
                console.log(`🔁 30 秒已到，重连流程结束。`, "info");
                if (!this.device.gatt?.connected) {
                    if (this.onLog) {
                        this.onLog("ManualReConnect", 0);//请手动重新扫描连接
                    }
                    reject(false); // 通知调用者：重连流程时间已到，可以继续后续逻辑
                }

            }, 30000);
        });
    }

    // 停止重连
    stopReconnecting() {
        if (this.reconnectInterval) {
            clearInterval(this.reconnectInterval);
            this.reconnectInterval = null;
        }
    }
    clearCurrentDeviceInfo(){
        this.device = null;
        this.currentDevice.characteristicAF01 = "";
        this.currentDevice.characteristicAF02 = "";
        this.currentDevice.characteristicFEE1 = "";
        this.currentDevice.isConnection = false
    }
}
export {
    BLEDeviceManager
}