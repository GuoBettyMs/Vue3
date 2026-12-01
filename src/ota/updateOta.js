import { GlobalFunction } from "@/utils/GlobalFunction.js"
import { FirmwareParser } from "@/ota/FirmwareParser.js"
import { BFirmwareParser } from "@/ota/BFirmwareParser.js"
import  i18n  from "@/locales/i18n.js"
const $t = i18n.global.t.bind(i18n.global)
const hostOrigin = window.location.origin.includes('localhost') ? 'https://szisd.com' : window.location.origin
class UpdateOta {
    // FirmwareURL = "https:/sz.isdt.co/ota/newfirmware.json";
    // FirmwareTestURL = "https://sz.isdt.co/ota/newfirmwareTest.json";
    // BLEFirmwareURL = "https://sz.isdt.co/ota/newble.json";
    // BLEFirmwareTestURL = "https://sz.isdt.co/ota/newbleTest.json";

    NewFirmwareURL =  hostOrigin + "/ota/newfirmware.json";
    NewFirmwareTestURL = hostOrigin + "/ota/newfirmwareTest.json";
    NewBLEFirmwareURL =  hostOrigin + "/ota/newble.json";
    NewBLEFirmwareTestURL =  hostOrigin + "/ota/newbleTest.json";

    deviceClassify = ['桌面充电器','移动电源','无人机与影像','遥控模型','外设']
    url = this.NewFirmwareTestURL
    urlBle = this.NewBLEFirmwareTestURL
    isBle = true

    constructor(context) {
        this.firmwareList = []
        this.matchedFirmware = null 
        this.upContext = context
        this.isDownloading = false
        this.tempFirmwareArray = null;
        this.manager = null;
        console.log(context,context.showModal)
        
        this.url = __BASE_PATH__.includes('weblink_test') ? this.NewFirmwareTestURL : this.NewFirmwareURL 
        this.urlBle = __BASE_PATH__.includes('weblink_test') ? this.NewBLEFirmwareTestURL  : this.NewBLEFirmwareURL 
    }

    async loadFirmwareList(isBle,category) {
        try {
            this.isBle = isBle;
            const requestUrl = isBle ? this.urlBle : `${this.url}?t=${Date.now()}`;
            const response = await fetch(requestUrl);
        
            if (!response.ok) throw new Error("获取固件列表失败");
            const data = await response.json();
            this.firmwareList = data.downloadList[category] || [];
            console.log("固件列表加载完成，共", this.firmwareList.length, "个设备",this.firmwareList);
        } catch (error) {
            console.log(`加载固件列表错误：${error.message}`, "error");
        }
    }
    loadDeviceImageFromFirmwareList() {
        
        this.matchedFirmware = this.firmwareList.find(item => {
            return item.deviceName && this.upContext.currentDeviceInfo.value.name.includes(item.deviceName)
        }
        )
        if (this.matchedFirmware && this.matchedFirmware.versionNumber) {
            this.upContext.currentDeviceInfo.value.serverVersion = this.matchedFirmware.versionNumber;
        }

    }
    checkUpgradeAvailability() {

        let updateAlert = {
            title: '',
            message: ''
        }
        if (this.upContext.currentDeviceInfo.value.appVersion === '未知' || this.upContext.currentDeviceInfo.value.serverVersion === '未知') {
            // upgradeStatus.textContent = '版本信息不完整，无法检测';

            updateAlert = {
                title: '',
                message: '版本信息不完整，无法检测'//
            }
            this.upContext.showModal.value = true
            this.upContext.alertInfo.value = updateAlert
            return;
        }

        const deviceVersion = this.upContext.currentDeviceInfo.value.appVersion.replace(/^V/, '');
        const serverVersion = this.upContext.currentDeviceInfo.value.serverVersion.replace(/^V/, '');
        // console.log("update",GlobalFunction.isNewerVersion("1.8", deviceVersion),this.upContext.currentDeviceInfo.value.appVersion);
        if (GlobalFunction.isNewerVersion(serverVersion, deviceVersion)) {
            if (!this.matchedFirmware) {
            } else if (!this.matchedFirmware.firmwareUrl) {
            } else {


                updateAlert = {
                    title: 'updateFirmware',//this.$t('updateFirmware'),//'Update firmware',//更新固件
                    message: `\r(${this.upContext.currentDeviceInfo.value.appVersion}->${this.upContext.currentDeviceInfo.value.serverVersion})\n\r${i18n.global.locale.value.includes("zh") ? this.matchedFirmware.information : this.matchedFirmware.informationEn}\r\n${$t('updateFirmware')}`               
                }
                this.upContext.updateBool.value = 1
                this.upContext.showModal.value = true
                this.upContext.alertInfo.value = updateAlert
            }

        }
    }
    async downloadFirmware(firmwareUrl) {
        let newAlertInfo = {
            title: "downFirmware",//下载固件中
            message: ""
        }
        try {

            this.isDownloading = true;
            // 更新状态
            this.upContext.alertInfo.value = newAlertInfo

            const response = await fetch(firmwareUrl);
            if (!response.ok) {
                newAlertInfo.title = "downFail"//下载失败
                this.alertErrorUI(newAlertInfo)
                throw new Error(`下载失败，状态码: ${response.status}`);
            }

            // 获取二进制数据并转换为Uint8Array
            const arrayBuffer = await response.arrayBuffer();
            this.tempFirmwareArray = new Uint8Array(arrayBuffer);

            // 验证下载结果
            if (this.tempFirmwareArray.length === 0) {
                newAlertInfo.title = "downEmpty"//下载的固件为空
                this.alertErrorUI(newAlertInfo)
                throw new Error("下载的固件为空");
            }

            // 下载完成后自动调用解析
            await this.parseFirmware(this.tempFirmwareArray.buffer);

        } catch (error) {
            this.tempFirmwareArray = null;
            newAlertInfo.title = "downFail"//下载失败"
            this.alertErrorUI(newAlertInfo)
            console.error("固件下载失败:", error);
        } finally {
            this.isDownloading = false;
        }
    }
    async parseFirmware(arrayBuffer) {
        let newAlertInfo = {
            title: "updateFirmware",//更新固件
            message: "parsing"//解析中
        }
        try {
            this.upContext.alertInfo.value = newAlertInfo


            let parser = null;
            if(this.isBle){
                parser = new BFirmwareParser();
            }else{
                parser = new FirmwareParser();
            }
            // const parser = new BFirmwareParser();

            let parseResult = parser.loadFirmware(arrayBuffer);
            if (this.manager.mainManager.hardwareInfoResp != null && this.manager.mainManager.hardwareInfoResp.hardwareMainVersionId != -1) {
                const minorIndexRef = { index: 0 };
                const deviceId  = GlobalFunction.byteArrayToInteger(this.manager.mainManager.hardwareInfoResp.deviceId, 8, minorIndexRef);
                
                if (parser.DeviceID != deviceId
                    || parser.HwMajorVersion != this.manager.mainManager.hardwareInfoResp.hardwareMainVersionId
                    || parser.HwMinorVersion != this.manager.mainManager.hardwareInfoResp.hardwareSubVersionId) { 
                    parseResult = false; 
                } 
            }

            if (parseResult) {
                this.upContext.parsedFirmware.value = parser;

                newAlertInfo.message = "parseSuccess"//解析成功
                this.upContext.alertInfo.value = newAlertInfo
                this.upContext.updateBool.value = 3

                this.upContext.startSendOta()

            } else {
                this.upContext.parsedFirmware.value = null;
                newAlertInfo.message = "parseFail"//固件解析失败
                this.alertErrorUI(newAlertInfo);
            }

        } catch (error) {
            this.upContext.parsedFirmware.value = null;
            newAlertInfo.message = "parseFail"//固件解析失败
            this.alertErrorUI(newAlertInfo)
            console.log("固件解析失败:", error);
        } finally {

        }
    }
    alertErrorUI(info) {
        this.upContext.alertInfo.value = info

        setTimeout(() => {

            this.upContext.showModal.value = false
            this.upContext.updateBool.value = 0
            this.upContext.currentDeviceInfo.value.deviceState = 'connect'

        }, 1500)
    }

}
export {
    UpdateOta
}