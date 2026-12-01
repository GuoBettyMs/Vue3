import { HIDDeviceManager } from "../deviceManager/HIDDeviceManager.js"
import { BLEDeviceManager } from "../deviceManager/BLEDeviceManager.js"
import { GlobalFunction } from "@/utils/GlobalFunction.js" 
import { Binding } from "../ble/packet/binding.js"
import { Cmd } from "../deviceManager/Cmd.js"
class Manager {
    bleBool = true //true:ble;false:hid
    isSending = false
    mainManager = null  //当前主要通信的管理者
    cmd = new Cmd() //蓝牙通信包的处理
    constructor(bool) {
        this.bleBool = bool
        this.cmd.bleBool = bool
        this.mainManager = this.bleBool ? new BLEDeviceManager() : new HIDDeviceManager()
    }
    setCallbacks(callbacks) {
        this.mainManager.onConnecting = callbacks.onConnecting || false
        this.mainManager.onConnected = callbacks.onConnected || null;
        this.mainManager.onDisconnected = callbacks.onDisconnected || null;
        this.mainManager.onDataReceived = callbacks.onDataReceived || null;
        this.mainManager.onLog = callbacks.onLog || null;
    }
    async connect(namePrefix) {
        return this.mainManager.connect(namePrefix)
    }
    // async disconnect(){
    //     await this.mainManager.disconnect()
    // }
    async sendInfoBind() {
        if (!this.bleBool) {
            await this.mainManager.sendData(1, this.cmd.INFO_DATA)
        } else {
            if (this.mainManager.currentDevice.deviceId != "") {
                // let uuidArray = JSON.parse(localStorage.getItem(this.mainManager.device.id))
                // const binding = new Binding();
                // if (uuidArray == null) {
                //     binding.uuid = GlobalFunction.generateRandomUint8Array()
                //     localStorage.setItem(this.mainManager.device.id, JSON.stringify(binding.uuid))
                // } else {
                //     binding.uuid = uuidArray
                //     this.mainManager.statusBinding = 1
                // }
                const binding = new Binding();
                binding.uuid = GlobalFunction.generateRandomUint8Array()
                binding.status = this.mainManager.statusBinding;
                this.mainManager.bindingArray = binding.assemble()

                /**发送AF02 特征 */
                await this.mainManager.sendBLECharacteristicValue(this.mainManager.currentDevice.characteristicAF02, this.mainManager.bindingArray)
            }
        }
    }
    // async sendData(packet){
    //     if(!this.bleBool){
    //         await this.mainManager.sendData(1, packet)
    //     }else{
    //         await this.mainManager.sendBLECharacteristicValue(this.mainManager.currentDevice.characteristicAF01, packet)
    //     }
    // }
    // 定义一个锁，标记是否正在发送


    async sendData(packet) {
        // 如果正在发送，等待锁释放
        while (this.isSending) {
            await new Promise(resolve => setTimeout(resolve, 10));
        }

        this.isSending = true; // 加锁
        try {
            if (!this.bleBool) {
                await this.mainManager.sendData(1, packet)
            } else {
                await this.mainManager.sendBLECharacteristicValue(this.mainManager.currentDevice.characteristicAF01, packet)
            }
        } finally {
            this.isSending = false; // 解锁
        }
    }
    async sendDataArray(packet) {
        if (!this.bleBool) {
            this.mainManager.setSendDataArray(packet)
            this.mainManager.sendDataInChunks()
        } else {
            this.mainManager.sendBLECharacteristicValue(this.mainManager.currentDevice.characteristicAF02, packet)
        }
    }
    async startReconnect() { //disconnect
        // this.mainManager.autoConnect = false
        await this.mainManager.disconnect()
        await this.mainManager.startReconnecting()


    }
    async disconnect(){
        await this.mainManager.disconnect()
    }



}
export {
    Manager
}