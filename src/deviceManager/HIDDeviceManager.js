// HIDDeviceManager.js
import { HardwareInfoResp } from "../ble/packet/305Resp/hardwareInfoResp.js";
export class HIDDeviceManager {
    constructor() {
        this.device = null;
        this.lastDeviceInfo = null;
        this.lastDataTimestamp = 0;
        this.reconnectInterval = null;
        this.reconnectAttempts = 0;
        this.MAX_RECONNECT_ATTEMPTS = 30;

        this.autoConnect = false

        this.hardwareInfoResp = null

        // 事件回调
        this.onConnected = null;
        this.onDisconnected = null;
        this.onDataReceived = null;
        this.onLog = null;

        this.onConnecting = false;

        this.sendDataArray = null;
        this.startIndex = 0;
    }

    setSendDataArray(data) {
        this.sendDataArray = data;
    }

    async sendDataInChunks() {
        if (!this.device || !this.device.opened) {
            console.log('请先连接HID设备', "error");
            return { success: false, currentIndex: this.startIndex };
        }

        if (this.sendDataArray == null) {
            console.log('没有数据需要发送', "error");
            return false; // 没有数据需要发送
        }
        // console.log(this.sendDataArray );
        
        const packageSize = 61; // 每个分包的最大长度
        const totalPackages = Math.ceil(this.sendDataArray.length / packageSize); // 计算总分包数
        
        if (this.startIndex < totalPackages) {
            try {
                // 计算当前分包的起始索引和结束索引
                const start = this.startIndex * packageSize;
                const end = Math.min(start + packageSize, this.sendDataArray.length);
                // 截取当前分包数据

                let packetizedData = [];
                if (this.startIndex == 0) {
                    packetizedData.push(...this.sendDataArray.slice(start, end));
                } else {
                    packetizedData.push(0x00); // 起始字节
                    packetizedData.push(...this.sendDataArray.slice(start, end));
                }
                packetizedData[0] = (packetizedData.length - 1) & 0xFF; // 设置起始字节为0x01
                
                const hexData1 = Array.from(packetizedData)
                    .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
                    .join(', ');
                
                this.startIndex++;
                if (this.startIndex >= totalPackages) {
                    this.sendDataArray = null; // 清空数据
                    this.startIndex = 0; // 重置索引
                }
                
                // 发送当前分包
                await this.device.sendReport(1, new Uint8Array(packetizedData));
                return true;
            } catch (error) {
                this.log(`发送失败: ${error.message}`, "error");
                console.error("发送报告时出错:", error);
                return false;
            }
        }
        return false;
    }

    // 添加主动断开连接方法
    async disconnect() {
        if (this.device && this.device.opened) {
            try {
                // 保存设备信息以便后续可能的重连
                this.lastDeviceInfo = {
                    vendorId: this.device.vendorId,
                    productId: this.device.productId,
                    productName: this.device.productName
                };
                
                // 移除事件监听器
                this.device.removeEventListener('disconnect', () => this.handleDisconnect());
                this.device.removeEventListener('inputreport', (e) => this.handleInputReport(e));
                
                // 关闭设备连接
                await this.device.close();
                console.log('已主动断开设备连接', "info");
                
                // 触发断开连接回调
                if (this.onDisconnected) {
                    this.onDisconnected();
                }
                
                // 清除当前设备引用，但保留lastDeviceInfo以便重连
                this.device = null;
                return true;
            } catch (error) {
                console.log(`断开连接时出错: ${error.message}`, "error");
                console.error("断开连接时出错:", error);
                return false;
            }
        }
        console.log('没有已连接的设备可断开', "info");
        return true;
    }

    // 设置事件回调
    setCallbacks(callbacks) {
        this.onConnecting = callbacks.onConnecting || false
        this.onConnected = callbacks.onConnected || null;
        this.onDisconnected = callbacks.onDisconnected || null;
        this.onDataReceived = callbacks.onDataReceived || null;
        this.onLog = callbacks.onLog || null;
    }

    // 连接设备
    async connect(deviceFilters) {
        try {
            console.log("正在请求设备...", "info",deviceFilters);

            const devices = await navigator.hid.requestDevice({
                filters: [
                    { usagePage: 0x01, usage: 0x04 },
                    { vendorId: 0x28E9 }
                ]
            });

            if (devices.length === 0) {
                /***test */
                if (this.onConnecting) {
                    this.onConnecting(
                        false,
                        {
                            code:8
                        }
                    );
                }
               
                // this.log('未选择任何设备', "error");
                return null;
            }
            if (this.onConnecting) {
                this.onConnecting(
                    true
                );
            }
            this.hardwareInfoResp = null
            return await this.setupConnection(devices[0]);
        } catch (error) {
            if (this.onConnecting) {
                this.onConnecting(
                    false,
                    error
                );
            }
            // this.log(`连接设备时出错: ${error.message}`, "error");
            console.error("连接设备时出错:", error);
            return null;
        }
    }

    // 建立连接
    async setupConnection(selectedDevice) {
        try {
            this.device = selectedDevice;
            
            console.log(`已选择设备: ${this.device.productName}`, "info");
            
            await this.device.open();
            console.log(`已成功连接设备！`, "success",this.device);

            // 存储设备信息用于后续重连
            this.lastDeviceInfo = {
                vendorId: this.device.vendorId,
                productId: this.device.productId,
                productName: this.device.productName
            };

            // 触发连接成功回调
            if (this.onConnected) {
                this.onConnected({
                    productName: this.device.productName || '未知设备',
                    vendorId: this.device.vendorId,
                    productId: this.device.productId
                });
            }

            // 监听设备断开事件
            
            navigator.hid.addEventListener("disconnect",()=> this.handleDisconnect());

            // 移除之前的输入报告监听器（如果有）
            this.device.removeEventListener('inputreport', (e) => this.handleInputReport(e));
            // 添加输入报告监听器
            this.device.addEventListener('inputreport', (e) => this.handleInputReport(e));

            return this.device;
        } catch (error) {
            console.log(`设备连接失败: ${error.message}`, "error");
            console.log("设备连接失败:", error);
            return null;
        }
    }

    // 发送数据
    async sendData(reportId, data) {
        if (!this.device || !this.device.opened) {
            
            console.log('请先连接HID设备', "error");
            return false;
        }
        
        try {
            // console.log("sendData",data);
            
            const hexData = Array.from(data)
                        .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
                        .join(', ');//转为16进制

            // this.log(`数据 : [${hexData}]...`, "info");

            if (data.length > 63) {
                // 数据长度超过64，进行分包发送
                const packageSize = 61; // 每个分包的最大长度
                const totalPackages = Math.ceil(data.length / packageSize); // 计算总分包数

                for (let i = 0; i < totalPackages; i++) {
                    // 计算当前分包的起始索引和结束索引
                    const start = i * packageSize;
                    const end = Math.min(start + packageSize, data.length);
                    // 截取当前分包数据

                    let packetizedData = [];
                    if (i == 0) {
                        packetizedData.push(...data.slice(start, end));
                    } else {
                        packetizedData.push(0x00); // 起始字节
                        packetizedData.push(...data.slice(start, end));
                    }
                    packetizedData[0] = (packetizedData.length - 1) & 0xFF; // 设置起始字节为0x01

                    const hexData = Array.from(packetizedData)
                        .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
                        .join(', ');

                    // 发送当前分包
                    
                    await this.device.sendReport(reportId, new Uint8Array(packetizedData));

                    // 可选：添加发送间隔（避免设备处理不过来）
                    await new Promise(resolve => setTimeout(resolve, 5)); // 10ms间隔
                }
            } else {
                const hexData = Array.from(data)
                    .map(byte => `0x${byte.toString(16).padStart(2, '0')}`)
                    .join(', ');

                await this.device.sendReport(reportId, data);
            }
            
            return true;
        } catch (error) {
            // this.log(`发送失败: ${error.message}`, "error");
            console.error("发送报告时出错:", error);
            return false;
        }
    }

    // 输入报告处理
    handleInputReport(event) {
        // console.log("input",event);
        
        const now = Date.now();
        const timestamp = new Date(now).toLocaleTimeString();
        const delta = now - this.lastDataTimestamp;
        this.lastDataTimestamp = now;

        const { data, reportId } = event;
        const values = new Uint8Array(data.buffer);
        
        //新增        
        if((values[4] & 0xFF) == 225){
            this.hardwareInfoResp = new HardwareInfoResp(5)
            this.hardwareInfoResp.parse(values)
        }
        // 触发数据接收回调
        if (this.onDataReceived) {
            this.onDataReceived({
                reportId,
                data: values,
                timestamp,
                delta,
                addressId:4
            });
        }
    }

    // 设备断开处理
    handleDisconnect() {
        // 触发断开连接回调
        if (this.onDisconnected) {
            this.onDisconnected(true);
        }
    }
    startReconnecting() {
        return new Promise((resolve,reject) => {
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
                    // 获取已配对的设备列表
                const devices = await navigator.hid.getDevices();
                console.log("disconnect",this.lastDeviceInfo,devices);
                
                // 查找与上次连接设备匹配的设备
                const matchedDevice = devices.find(d =>
                    d.vendorId === this.lastDeviceInfo.vendorId &&
                    d.productId === this.lastDeviceInfo.productId
                );

                if (matchedDevice) {
                    // 尝试连接找到的设备
                    const connectedDevice = await this.setupConnection(matchedDevice);
                    if (connectedDevice) {
                        clearInterval(this.reconnectInterval);
                        this.reconnectInterval = null;
                        console.log(`设备重启后自动重连成功！`, "success");
                        if(this.reconnectInterval){
                            clearTimeout(this.reconnectInterval);
                            this.reconnectInterval = null;
                        }
                        resolve(true)
                    }  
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
                if(this.device && this.device.opened){
                    if (this.onLog) {
                        this.onLog("请手动重新扫描连接", 0);////请手动重新扫描连接
                    }
                    reject(false); // 通知调用者：重连流程时间已到，可以继续后续逻辑
                }
                
            }, 30000);
        });
    }
    // // 开始重连
    // startReconnecting() {
    //     // 清除任何现有的重连定时器
    //     if (this.reconnectInterval) {
    //         clearInterval(this.reconnectInterval);
    //     }

    //     this.reconnectAttempts = 0;
    //     console.log(`设备重启中，将在${this.MAX_RECONNECT_ATTEMPTS}秒内尝试自动重连...`, "info");

    //     // 每1秒尝试重连一次
    //     this.reconnectInterval = setInterval(async () => {
    //         this.reconnectAttempts++;

    //         // 触发重连状态更新
    //         if (this.onLog) {
    //             console.log(`正在重连...(${this.reconnectAttempts}/${this.MAX_RECONNECT_ATTEMPTS})`, "reconnect");
    //         }

    //         // 达到最大尝试次数，停止重连
    //         if (this.reconnectAttempts >= this.MAX_RECONNECT_ATTEMPTS) {
    //             clearInterval(this.reconnectInterval);
    //             this.reconnectInterval = null;
    //             console.log(`自动重连尝试已达最大次数(${this.MAX_RECONNECT_ATTEMPTS})，请手动连接`, "error");
    //             return;
    //         }

    //         // 尝试重连到设备
    //         try {
    //             // 获取已配对的设备列表
    //             const devices = await navigator.hid.getDevices();
    //             console.log("disconnect",this.lastDeviceInfo,devices);
                
    //             // 查找与上次连接设备匹配的设备
    //             const matchedDevice = devices.find(d =>
    //                 d.vendorId === this.lastDeviceInfo.vendorId &&
    //                 d.productId === this.lastDeviceInfo.productId
    //             );

    //             if (matchedDevice) {
    //                 // 尝试连接找到的设备
    //                 const connectedDevice = await this.setupConnection(matchedDevice);
    //                 if (connectedDevice) {
    //                     clearInterval(this.reconnectInterval);
    //                     this.reconnectInterval = null;
    //                     console.log(`设备重启后自动重连成功！`, "success");
    //                 }
    //             }
    //         } catch (error) {
    //             console.log(`重连尝试 ${this.reconnectAttempts} 失败:`, error);
    //         }
    //     }, 1000); // 1秒尝试一次
    // }

    // 停止重连
    stopReconnecting() {
        if (this.reconnectInterval) {
            clearInterval(this.reconnectInterval);
            this.reconnectInterval = null;
        }
    }

    // 日志输出
    log(message, type = "normal") {
        if (this.onLog) {
            this.onLog(message, type);
        } else {
            console.log(`[${type}] ${message}`);
        }
    }

    // 检查设备是否已连接
    isConnected() {
        return this.device && this.device.opened;
    }
}
    