// src/utils/bridge.js

/**
 * 统一发送数据到设备
 * @param {Object} manager - HID/BLE Manager 实例
 * @param {Uint8Array|Array} data - 要发送的字节数据
 * @param {Object} options - 配置项
 * @param {boolean} options.isCycle - 是否设置为循环数据
 * @param {boolean} options.isBleCmd - 是否使用带特征值的 sendBleData
 */
export const sendDeviceData = async (manager, data, options = {}) => {
    const { isCycle = false, isBleCmd = false } = options;
    if (!data) return;

    if (window.nativeBridge != null) {
        const base64 = btoa(String.fromCharCode.apply(null, data));
        if (isCycle) {
            return window.nativeBridge.setByteArrayCycleData(base64);
        }
        if (isBleCmd) {
            return window.nativeBridge.sendBleData(base64, "AF01");
        }
        return window.nativeBridge.setByteArrayOnlyOnceData(base64);
    } else if (manager) {
        return manager.sendData(data);
    }
};

/**
 * 停止循环数据
 */
export const stopCycleData = async () => {
    if (window.nativeBridge != null) {
        return new Promise((resolve) => {
            window.nativeBridge.removeAllByteArrayCycleData(() => {
                console.log('移除旧循环数据完成');
                resolve();
            });
        });
    }
};