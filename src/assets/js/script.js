// ==============================================
// 【全局立即执行】原生桥接初始化 —— 不依赖任何DOM！！！
// ==============================================
let nativeBridge;
let bridgeTypeName = "未检测";
window.lastDataTimestamp = Date.now();

// 立即执行，不需要DOM
initNativeBridge();

function initNativeBridge() {
    try {
        if (window.nativeBridge) {
            nativeBridge = window.nativeBridge;
            bridgeTypeName = "Android 原生桥接";
        }
        else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeBridge) {
            //前端传递参数,iOS 移动端 func userContentController (::) 通过以下方法接口,处理接收到的数据
            nativeBridge = {
                backToHome: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "backToHome" }) },
                // stopBleScan: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "stopBleScan" }) },
                // disconnectBle: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "disconnectBle" }) },
                // connectDevice: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "connectDevice" }) },
                // cancelConnectionTask: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "cancelConnectionTask" }) },
                sendBleData: function (a, b) { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "sendBleData", data: a, charType: b }) },
                setByteArrayCycleData: function (a) { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "setByteArrayCycleData", data: a }) },
                setByteArrayOnlyOnceData: function (a) { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "setByteArrayOnlyOnceData", data: a }) },
                removeAllByteArrayCycleData: function () { window.webkit.messageHandlers.nativeBridge.postMessage({ method: "removeAllByteArrayCycleData" })}

            };
            bridgeTypeName = "iOS WKWebView 桥接";
        }
        else {
            nativeBridge = null
            bridgeTypeName = "浏览器模式";
        }
    } catch (e) {
        nativeBridge = null
        bridgeTypeName = "初始化异常";
    }
}

// 挂载到全局 → Vue 一进来就能读到
window.nativeBridge = nativeBridge;
window.bridgeTypeName = bridgeTypeName;

// ==============================================
// 【安全回调】提前挂载，不依赖DOM
// ==============================================
window.bleCallback = function (type, msg) {
    try {

        console.log("[原生调用] bleCallback:", type, msg);
        // 有日志函数就输出
        if (window.addLog) {
            switch (type) {
                case 'ble_data':
                    try {
                        let binary = atob(msg);
                        let bytes = [];
                        for (let i = 0; i < binary.length; i++) {
                            bytes.push(binary.charCodeAt(i));
                        }

                        let bytesUint8 = new Uint8Array(binary.length);
                        for (let i = 0; i < binary.length; i++) {
                            bytesUint8[i] = binary.charCodeAt(i);
                        }

                        const now = Date.now();
                        const timestamp = new Date(now).toLocaleTimeString();
                        const delta = now - window.lastDataTimestamp;
                        window.lastDataTimestamp = now;

                        const data = {
                            reportId: 1,
                            data: bytesUint8,
                            timestamp,
                            delta,
                            addressId: (bytesUint8[0] == 225 || bytesUint8[0] == 25) ? 0 : 1

                        };

                        // ✅ 安全调用（判断存在才调用）
                        if (window.bleReceivedHandler) {
                            // window.addLog('info', '接收：[');
                            window.bleReceivedHandler(data);

                        }
                        // addLog('info', '接收：[' + bytes.join(',') + ']');
                    } catch (e) {
                        addLog('error', `接收数据异常，原始msg：${msg}，错误信息：${e.message}，错误堆栈：${e.stack}`);
                    }
                    break;

                case 'success': addLog('success', '成功：' + msg); break;

                case 'error': addLog('error', '错误：' + msg); break;

                case 'connect_status':

                    addLog('info', '连接状态：' + msg);
                    // 将桥接层 BLE 连接状态通过回调分发给已注册的组件
                    const status = String(msg).toLowerCase();
                    const isConnected = (status === 'true');
                    if (window.bleConnectStatusHandler) {
                        window.bleConnectStatusHandler(isConnected, msg);
                    }
                    break;
                case 'disconnect':
                    addLog('info', '已断开');
                    if (window.bleDeviceInfo) { window.bleDeviceInfo.connectState = false; updateDeviceInfo(window.bleDeviceInfo); }
                    break;
                case 'name':
                    const deviceName = String(msg);
                    // 将设备名称通过回调分发给已注册的组件
                    if (window.bleDeviceNameHandler) {
                        addLog('info', '设备名称：' + deviceName);
                        window.bleDeviceNameHandler(deviceName);
                    }
                    break;
                default: addLog('info', type + '：' + msg);

            }
        }

    } catch (e) {
        console.error("bleCallback 错误", e);
    }
};

// ==============================================
// 日志面板配置开关
// ==============================================
// 设置为 true 则加载日志面板，false 则不加载
window.enableLogPanel = false;

// ==============================================
// 下面是日志面板相关（仅DOM渲染后执行）
// ==============================================
let logPanel, deviceInfoList;

// 初始化降级的 addLog 函数（避免未加载日志面板时调用出错）
window.addLog = function(type, message) {
    // 默认什么都不做，如果需要可以输出到控制台
    // console.log(`[${type}] ${message}`);
};

function waitForDOM() {
    // 如果日志面板未启用，直接返回
    if (!window.enableLogPanel) {
        return;
    }
    
    logPanel = document.getElementById('logPanel');

    if (!logPanel) {
        setTimeout(waitForDOM, 100);
        return;
    }

    initUIActions();
}

function initUIActions() {
    window.addLog = function (type, message) {
        try {
            const timestamp = new Date().toLocaleTimeString();
            const logItem = document.createElement('div');
            logItem.className = 'log-item log-' + type;
            logItem.innerHTML = '[' + timestamp + '] ' + message;
            logPanel.appendChild(logItem);
            logPanel.scrollTop = logPanel.scrollHeight;
        } catch (e) { }
    };

    // 绑定清空日志按钮
    const clearLogBtn = document.getElementById('clearLogBtn');
    if (clearLogBtn) {
        clearLogBtn.addEventListener('click', () => {
            logPanel.innerHTML = '';
        });
    }

    // 输出桥接状态
    addLog("info", "=======================================");
    addLog("info", "✅ 桥接类型：" + bridgeTypeName);
    addLog("info", "=======================================");

    addLog('info', 'BLE 调试面板已加载 ✅');
}

// 启动DOM等待
waitForDOM();