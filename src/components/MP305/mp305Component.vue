<template> 
    <!-- 公共弹窗 -->
    <modal-component :is-visible="showModal" :title="alertInfo.title" :message="alertInfo.message"
        :connect-bool="connectBool" :update-bool="updateBool" :progress="progress"
        @confirm="handleConfirm" @close="closeModal"></modal-component>
  
    <!-- 设备绑定页面 -->
    <div v-if="!isConnected" :class="{ 'no-click-content': !isConnected }" style="height:100%">
        <head-component :current-component="'mp305'" :logo="getDeviceLogo" :is-mobile="isMobile"
            :on-back-event="goBackWebLink" :on-language-event="handleLanguage"></head-component>

        <scan-component @on-request="initConnect" v-if="!isConnected"
            :class="{ 'scan-content-binding': bleBool }" :support-obj="supportObj"></scan-component>
    </div>

    <!-- 设备实际页面 -->
    <div v-if="isConnected && !isMobile" class="bg" >
        <div class="header">
            <img :src="defaultBg" class="header-logo" alt="logo" @click="goBackWebLink" />

            <!-- role="tablist" / role="tab" 让屏幕阅读器识别这是 tab 控件；
            aria-selected 告诉阅读器哪个是选中态；
            aria-label 给按钮组一个名称。 -->
            <div class="btn-group" role="tablist" aria-label="功能切换">
                <button
                v-for="btn in buttons"
                :key="btn.key"
                :aria-selected="activeIndex === btn.id"
                :class="['tab-btn', { active: activeIndex === btn.id }]"
                :style="{ flexGrow: getFlex(btn.id) }"
                @click="activeIndex = btn.id"
                @keydown.left.prevent="moveTab(-1)"
                @keydown.right.prevent="moveTab(1)"
                >
                <span class="icon" aria-hidden="true">{{ btn.icon }}</span>
                <span v-if="activeIndex === btn.id" class="label">{{ $t(getCurrentTabTitle) }}</span>
                </button>
            </div>

            <div
                v-show="!isMobile"
                class="language-con"
                :class="{ 'language-con-active': langActive }"
                @click="langActive = !langActive"
                @mouseenter="handleMouseEnter"
                @mouseleave="handleMouseLeave"
            >
                <div class="language-icon"></div>
                <span v-show="!langActive" class="language-span">
                {{ currentLang.indexOf('zh') !== -1 ? 'CN' : 'EN' }}
                </span>
                <ul v-show="langActive">
                    <li @click="handleLanguage('zh-CN')" :class="{'lang-active': currentLang.indexOf('zh') !== -1}">简体中文</li>
                    <li @click="handleLanguage('en-US')" :class="{'lang-active': currentLang.indexOf('en') !== -1}">English</li>
                </ul>
            </div>
        </div>
        
        <div class="body">
            <keep-alive>
                <component :is="currentComponent" v-bind="currentComponentProps"/>
            </keep-alive>
        </div>

        <div class="footer"></div>
    </div>
</template>

<script setup>
import { provide, markRaw } from 'vue'
import { ref, computed, watch, shallowRef, onDeactivated, onUnmounted, onMounted, getCurrentInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { GlobalFunction } from '@/utils/GlobalFunction.js'

/***************** 导入: BLE/HID  *****************/
import { Manager } from '@/deviceManager/Manager.js'
import { BleConnection, verdictBrowser } from '@/utils/constant.js'
import { createOtaContext } from '@/composables/useOtaContext.js'

/***************** 导入: 协议请求/解析 *****************/
import { UpdateOta } from '@/ota/updateOta.js'
import { OtaResp } from '@/ota/otaResp.js' 
import { DPConnectModel, DPStateModel, DPStateResp } from '@/ble/packet/305Resp/dpstateResp.js'
import { HardwareInfoResp } from '@/ble/packet/305Resp/hardwareInfoResp.js'
import { DP3005Resp } from '@/ble/packet/305Resp/DP3005Resp.js'
import { DP3005Req } from '@/ble/packet/305Req/DP3005Req.js'
import { PDOMainResp, PDOModel } from '@/ble/packet/305Resp/pdomainResp.js'
import { ChargeModel, ChargeInfoResp, ChargeResp } from '@/ble/packet/305Resp/chargeResp.js'
import { PDOResp } from '@/ble/packet/305Resp/pdoResp.js'
import { ProgrammableSearchResp, ProgrammableOutputResp } from '@/ble/packet/305Resp/ProgrammableSearchResp.js';
import { ProgramResp, ProgramModel } from '@/ble/packet/305Resp/pogramResp.js';

/***************** 导入: UI 渲染 *****************/
import { DP3005Model } from '@/components/MP305/Model/model.js' 
import defaultBg from '@/assets/image/mp305/WebLink.svg'
import ModalComponent from './customDialog.vue'
import HeadComponent from '@/components/MP305/headComponent.vue'
import InfoComponent from '@/components/MP305/panels/InfoComponent.vue'
import ScanComponent from '@/components/MP305/scanComponent.vue'


/***************** 变量: 多语言 *****************/
const { locale } = useI18n()
const router = useRouter()
const {proxy} = getCurrentInstance()
const { t } = useI18n({ useScope: 'global' })
const langActive = ref(false)
const isMouseInContainer = ref(false)

/***************** 变量: 通信 *****************/
const isMobile = ref(false)                                //true 走 window.nativeBridge 原生桥接，false 走前端 manager
let manager = null                                         //通信管理者实例：bleBool=true 时是蓝牙 Manager，false 时是 HID Manager
const supportObj = ref({hidBool: false,bleBool: false})    //设备能力探测：hidBool 是否支持有线、bleBool 是否支持蓝牙
const bleBool = ref(false)                                 //通信方式标志：true = 蓝牙无线，false = HID 有线
const connectBool = ref(false)                             //是否正在进行scan-component的设备绑定事件 initConnect(),用于判断返回时是否需要断联设备
const isConnected = ref(false)                             //设备是否已连接, template 通过该值自动显示或隐藏设备页面
const updateBool = ref(0)                                  //0-1:普通弹窗状态 2:下载固件 3：下载更新 4:rebind 5:提示发送数据状态
const ota = ref(false)                                     //是否处于 OTA 升级模式（为 true 时不走普通查询、走固件解析）
let upOta = null
let otaManager = null
const progress = ref(0)                                    //升级进度 0–100
const parsedFirmware = ref(null)                           //解析后的固件对象（含 appStorageOffset、appSize、firmwareData），OTA 用

/***************** 变量: 协议 *****************/

let dpReq = new DP3005Req()                                //协议命令请求构造器
const codeMap = {
    0: 0xC9,
    1: 0xE3,
    2: 0xE9,
    3: 0xEF
}                                                          //不同模式的请求远程连接命令映射到命令码,0-info,1-programmable ,2-typeC,3-charge
let packUser = null                                        //当前待发送的包数据,含请求命令码、请求参数或设置参数
let reqSendBool = false                                    //是否正在发请求，防止重入
let abortController = null                                 //AbortController，让新请求中断上一次等待
let responseResolver                                       //保存 Promise 的 resolve 函数，供外部（收到数据时）调用
let isResponseReceived = false                             //是否已收到特定响应,外部收到目标响应时就能通过 responseResolver(true) 提前结束等待
let childPacket = false                                    //针对 hid 模式,是否为分包的后续包
let totalPacket = []                                       //针对 hid 模式,分包拼接后的完整包
const currentDeviceInfo = ref({
    name: '',
    id: '未知ID',
    deviceState: BleConnection.Scan,
    hardwareVersion: 'V---',
    bootVersion: '未知',
    appVersion: 'V---',
    serverVersion: '---'
});                                                         //当前设备信息
const dpModel = new DP3005Model()                           //数据模型
const workState = ref(new DP3005Resp())                     //当前工作状态
let currentReadResp = ""                                    //programmation 子行总数据回调,防止重复请求
const systemSets = ref(new DPStateModel())                  // system setting 初始值
let systemNewSets = new DPStateModel()                      // system setting 新值
const connectSets = ref(new DPConnectModel())               // remote connect setting 初始值
let connectNewSets = new DPConnectModel()                   // remote connect setting 新值


/***************** 变量: ui *****************/

const srcInfoList = ref([]);
let srcNewInfoList = [];
const showModelOmit = ref(false)                            //针对手机端,设置页面底部按钮显示哪种图标
const selectListBool = ref(true)                            //针对手机端,true代表,当前是设置页面次列表,返回的是设置页面主列表
const showModal = ref(false)                                //弹窗是否显示
const alertInfo = ref({ title: "", message: "" })           //弹窗标题/文案
const activeIndex = ref(0)                                  //当前选中的tab 索引,0-InfoComponent, 1-presetComponent, 2-settingComponent
const currentComponent = ref(markRaw(InfoComponent))        //当前面板组件
const buttons = ref([
  { id: 0, key: 'a', label: 'Regulated DC Power', icon: '📋', component: InfoComponent},
  { id: 1, key: 'b', label: '功能 B', icon: '📋', component: ScanComponent },
  { id: 2, key: 'c', label: '功能 C', icon: '📋', component: ScanComponent },
])
const realTime = ref(null)                                  //USB 连接判断
let isProcessingC8 = false                                  //C8 命令处理中，为 true 时暂停 C2
let listTimer = 0                                           //列表刷新定时器
const rollerTimer = ref(null)                               //info 页面前端模式下设定电压或设定电流,[实时更改],开启滚轮定时器,500 ms发送一次数据
const isProcessingCommand = ref(false)                      // 远程连接下,发送设定电压或设定电流,在收到回调前,锁变量：true 表示锁定（禁止触摸），false 表示允许
provide('isProcessingCommand', isProcessingCommand);        // 提供给后代组件


/* preset setting */
const delBool = ref(false)                                  //预设页面中 programation 是否删除了指定父行
const sendEditTimer = ref(null)                             //预设页面中编辑防抖/延时发送
const indexNav = ref(0)                                     //preset 导航索引,0-program,1-usb

/* programmation 结构
* 父行1(ui:索引、名称, 数据:名称、子行总数)
*   -子行1(ui:索引、电压、电流、时间; 数据:电压、电流、时间 )
*   -子行2
*   -...
*   -子行99
* 父行2
*   ...
* ...
* 父行10
*/
const programmableNumber = ref(0)                            //父行总数
const ProgrammableReadIndex = ref(0)                         //正在查询的父行索引
const programItemList = ref([])                              //指定父行下的所有子行,主要数据:{电压、电流、时间}
const programCurrentList = ref([])                           // programmable page 显示的子列表,即某父行的所有子行
const programList = ref([])                                  //父行总对象, 有 programmableNumber 个对象,每个对象: {父行名称, 父行嵌套的子行总数}
const programCurrentObj = ref({
    index: 0,
    length: 0
})                                                           //某个父行对象: {父行名称, 父行嵌套的子行总数}
let frequency = 0                                            //数据被拆分的次数,由于子行总数最多99,防止进程堵塞,因此当子行总数大于10,拆成分包,每次仅接收10个数据

/* Type-C 结构
* 父行1(ui:索引、名称、功率, 数据:名称、功率)
*   -子行1(ui:索引、电压、电流; 数据:电压、电流 )
*   -子行2
*   -...
*   -子行7/8
* 父行2
*   ...
* ...
* 父行10
*/
const usbList = ref([])                                      //父行总对象,共10个对象,每个对象:{索引,名称,功率,子行总数,子列表总数据}
const pdoObj = ref({
    pdoCurrentIndex: 0,
    pdoTitle: 0,
    pdoPower: 0
})                                                           //指定父行,{正在查询的父行索引, 父行名称, 子行总数}

/* charge setting  */
const chargeSets = ref([])                                   //充电设置
// const changeBool = ref(false); 未使用
const popHight = ref(44)                                     //充电页面顶部高度 44



/* 接收 infocomponent 子组件参数的公共方法: changeData 中的 key 键 */
const KEY = {
  SET_VOLTAGE: 'setVoltage',
  SET_CURRENT: 'setCurrent',
  REFRESH: 'refresh',
  REMOTE_CON: 'remoteCon',
  PROGRAM_CONTROL: 'programControl',        //E2 上一个、暂停、下一个控制
  REAL_CHANGE: 'realChange',
  UPDATE_BOOL: 'updateBool',        //E8 更新PDO数据 
  SRC_TEST: 'srcTest',              //SRC模式远程连接设置参数
  OUTPUT: 'output',
  MODEL: 'model',
  BATTERY_TYPE: 'batteryType',       //EE 电池类型
};

const MODEL = { INFO: 0, PROGRAMMABLE: 1, PDO: 2, CHARGE: 3 };

// realChange 语义：1=电压实时, 2=电流实时, 3=都实时
const REALTIME = { NONE: 0, VOLTAGE: 1, CURRENT: 2, BOTH: 3 };

/********************************************* 
* 生命周期
********************************************/


onDeactivated(() => {
    workState.value = new DP3005Resp()
})


onUnmounted(() => {
    if (manager) {
        manager.disconnect();
        manager.mainManager.onConnected = null;
        manager.mainManager.onDisconnected = null;
        manager.mainManager.onDataReceived = null;
        abortController = null;
        manager = null;
    }
    if (realTime.value) {
        clearInterval(realTime.value);
        realTime.value = null;
    }
    if (sendEditTimer.value) {
        clearTimeout(sendEditTimer.value)
        sendEditTimer.value = null
    }

    if (isMobile.value) {
        //console.log('移除监听,并清除时间戳, 清理注册给原生桥接脚本的回调');
        // 移除语言变化监听器
        window.removeEventListener('languagechange', getLanguage)
        
        if (bleBool.value && manager && manager.mainManager) {
            manager.mainManager.removeListener()
        }

        // 清理注册给原生桥接脚本的回调
        if (window.bleConnectStatusHandler) {
            window.bleConnectStatusHandler = null
        }

        if (window.bleConnectDeviceNameHandler) {
            window.bleConnectDeviceNameHandler = null
        }

        if (window.bleReceivedHandler) {
            window.bleReceivedHandler = null
        }
        
    }

})



/** infocomponent 工作状态模式发生变化,查询初始数据 */
watch(() => activeIndex.value, (newVal) => {
    if (newVal == 0) {
        if (realTime.value) {
            clearInterval(realTime.value);
            realTime.value = null;
        }
        console.log('当前组件是 info, 根据工作状态模式 ', workState.value.model, '查询对应的工作状态循环数据')
        if (workState.value.model == 1) {
            packUser = dpReq.ProgrammableREADCmd(programCurrentObj.value.index);
            if (window.nativeBridge != null) {
                console.log('监听 currentTab.value, 查询 d8 ');
                var base64 = btoa(String.fromCharCode.apply(null, packUser));
                window.nativeBridge.setByteArrayOnlyOnceData(base64);
            }else{
                manager.sendData(packUser);
            }
        } else if (workState.value.model == 2) {
            packUser = dpReq.pdoSearchCmd(pdoObj.value.pdoCurrentIndex);
            if (window.nativeBridge != null) {
                console.log('监听 currentTab.value, 查询 d0 ');
                var base64 = btoa(String.fromCharCode.apply(null, packUser));
                window.nativeBridge.setByteArrayOnlyOnceData(base64);
            }else{
                manager.sendData(packUser);
            }
        } else {
            if (window.nativeBridge != null) {
                sendPacketData();
            }else{
                sendPacketData();
            }
        }
    } else {
        if (!bleBool.value) {
            if (realTime.value) {
                clearInterval(realTime.value);
                realTime.value = null;
            }
            if (currentDeviceInfo.value.deviceState != BleConnection.Ota) {
                console.log('hid 模式, 发送USB连接判断指令 ')
                realTime.value = setInterval(() => {
                    packUser = dpReq.RealTime_DATA;
                    manager.sendData(packUser);
                    packUser = null;
                }, 3000);
            }
        }
    }
});


/* 手动切换组件 */
watch(activeIndex, (val) => {
    const item = buttons.value.find(b => b.id === val)
    if (!item) return
    switch (val) {
        case 0:
            if (window.nativeBridge != null){
                window.nativeBridge.removeAllByteArrayCycleData();
                console.log('watch 监听切换组件 -> infoComponent, 关闭前面的循环协议', workState.value.model);
                
                if (workState.value.model == 1 || workState.value.model == 2) {
                    console.log('已切换成功新组件, 发送 de');
                    var base64 = btoa(String.fromCharCode.apply(null, dpReq.ProgrammableInfo_DATA));
                    window.nativeBridge.setByteArrayCycleData(base64);
                }
            }
            break
        default:
            break
        // case 'setComponent':
        //     if (window.nativeBridge != null){
        //         window.nativeBridge.removeAllByteArrayCycleData();
        //         console.log('watch 监听切换组件 -> setComponent, 关闭前面的循环协议');
        //     }
        //     currentComponent.value = markRaw(SetComponent)
        //     break
        // case 'editComponent':
        //     if (window.nativeBridge != null){
        //         window.nativeBridge.removeAllByteArrayCycleData();
        //         console.log('watch 监听切换组件 -> editComponent, 关闭前面的循环协议, 此时预设页面索引', indexNav.value);
        //     }
        //     currentComponent.value = markRaw(EditComponent)
        //     break
    }
    currentComponent.value = markRaw(item.component)
}, { immediate: true })


/** 当 infocomponent 工作模式发生改变,更改为对应的远程连接设置参数 **/
watch(() => workState.value.model, async (newVal, oldVal) => {
    let remoteCon = connectSets.value.remoteCon;
    if (newVal == 0) {
        connectSets.value = new DPConnectModel();
        if (window.nativeBridge != null) {
            new Promise((resolve) => {
                window.nativeBridge.removeAllByteArrayCycleData(resolve);
                console.log('移除旧循环数据完成，开始发送新的循环数据  c2');
            });

            var base64 = btoa(String.fromCharCode.apply(null, dpReq.INFO_DATA))
            await window.nativeBridge.setByteArrayCycleData(base64)
        }
    } else if (newVal == 1) {
        connectSets.value = new ProgramModel();
        packUser = dpReq.ProgrammableMain_DATA;
        if (window.nativeBridge != null) {
            console.log('监听 workState.value.model, 发送 dc 读取可编程数据');
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            await window.nativeBridge.setByteArrayOnlyOnceData(base64);

            new Promise((resolve) => {
                window.nativeBridge.removeAllByteArrayCycleData(resolve);
                console.log('移除旧循环数据完成，开始发送新的循环数据  de');
            });

            var base64 = btoa(String.fromCharCode.apply(null, dpReq.ProgrammableInfo_DATA))
            await window.nativeBridge.setByteArrayCycleData(base64)
        }else{
            await manager.sendData(packUser);
        }
        const _ = await waitForSpecificResponse(0xDD);

    } else if (newVal == 2) {
        connectSets.value = new PDOModel();
        packUser = dpReq.PDOMain_DATA;
        // await manager.sendData(packUser);
        if (window.nativeBridge != null) {
            console.log('监听 workState.value.model, 查询 e4 ');
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            await window.nativeBridge.setByteArrayOnlyOnceData(base64);

            new Promise((resolve) => {
                window.nativeBridge.removeAllByteArrayCycleData(resolve);
                console.log('移除旧循环数据完成，开始发送新的循环数据  de');
            });

            var base64 = btoa(String.fromCharCode.apply(null, dpReq.ProgrammableInfo_DATA))
            await window.nativeBridge.setByteArrayCycleData(base64)
        }else{
            await manager.sendData(packUser);
        }
    } else if (newVal == 3) {
        connectSets.value = new ChargeModel();
        packUser = dpReq.ChargeSearch_DATA;
        // await manager.sendData(packUser);
        if (window.nativeBridge != null) {
            console.log('监听 workState.value.model, 查询 ea ');
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            await window.nativeBridge.setByteArrayOnlyOnceData(base64);

            new Promise((resolve) => {
                window.nativeBridge.removeAllByteArrayCycleData(resolve);
                console.log('移除旧循环数据完成，开始发送新的循环数据  ec');
            });
            
            var base64 = btoa(String.fromCharCode.apply(null, dpReq.ChargeInfo_DATA))
            await window.nativeBridge.setByteArrayCycleData(base64)
        }else{
            await manager.sendData(packUser);
        }
    }
    connectSets.value.remoteCon = remoteCon;
    if (newVal != 3 && activeIndex.value == 0) {
        syncSameProperties(connectSets.value, workState.value)
        console.log('监听 workState.value.model,' , oldVal, '-> ', newVal, '更改远程连接设置参数' )
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value))
    }
});


/** 弹窗显示充电错误 **/
// watch(() => workState.value.chargeError, (newVal) => {
//     console.log('监听 充电错误:', newVal)
//     if (newVal == 0) {
//         showModal.value = false;
//     } else {
//         showModal.value = true;
//         updateBool.value = 5;
//         alertInfo.value.message = "";
//         alertInfo.value.title = t(getByteType(workState.value.model == 3 ? 4 : 2, newVal, currentDeviceInfo.value.name));
//         setTimeout(() => {
//             if (showModal.value) {
//                 showModal.value = false;
//             }
//         }, 3000);
//     }
// });


onMounted(() => {
    // supportObj.value = verdictBrowser();  //注释掉,预防移动端页面被纯黑页面覆盖

    console.log("进入 onMounted, 当前模式: ", isMobile.value, '(true 走 window.nativeBridge 原生桥接,false 走前端 manager)');
    if (!isMobile.value) {
        // console.log("浏览器模式,判断是否支持 hid、ble")
        supportObj.value = verdictBrowser()

        if (!supportObj.value.hidBool && !supportObj.value.bleBool) {
            showModal.value = true
            alertInfo.value.message = 'noSupport'
        }

        if (!supportObj.value.bleBool) {
            showModal.value = true
            alertInfo.value.message = 'noSupportBle'
        }
    }else{
        if (manager) {
            manager.mainManager.removeListener()
        }
        
        // 添加语言变化监听器
        window.addEventListener('languagechange', getLanguage)
        
        // ✅ 安全注册：只暴露接收数据的方法，不暴露整个实例
        window.bleReceivedHandler = (data) => {
            // console.log('调用内部的方法接收数据 ', data);
            displayReceivedData(data);
        }

        // 注册 BLE 连接状态回调，供原生桥接脚本复用
        window.bleConnectStatusHandler = (connected) => {
            console.log('BLE 连接状态回调, bleBool.value = ', connected);
            bleBool.value = connected;
        }

        // 注册 名称回调，供原生桥接脚本复用
        window.bleDeviceNameHandler = (name) => {
            console.log('名称回调 name: ', name);
        }
        
    }

    syncSameProperties(connectSets.value, workState.value);
    chargeSets.value = dpModel.chargeSettings;
    
})

/* 设备实际页面组件 */
const currentComponentProps = computed(() => {
  switch (activeIndex.value ) {
    case 0: //infoComponent
      return {
          isMobile: isMobile.value,
          currentDeviceInfo: currentDeviceInfo.value,   //infoComponent 通过属性'name'区分设备是305还是3010
          connectSets: connectSets.value,               //远程连接设置
          workState: workState.value,                   //infoComponent 工作状态
          onRefreshData: (params) => changeData(params),
          // programCurrentList: programCurrentList.value,
        };
    case 1: //presetComponent
        return {
            // isMobile: isMobile.value,
            // currentDeviceInfo: currentDeviceInfo.value,
            // selectListBool: selectListBool.value,
            // systemSets: systemSets.value,
            // serverVersion: currentDeviceInfo.value.appVersion,
            // onRefreshData: (params) => sendSystemData(params),
            // onAcceptEvent: (bool) => settingSelect(bool)
        };
    case 2: //settingComponent
        return {
            // isMobile: isMobile.value,
            // currentDeviceInfo: currentDeviceInfo.value,
            // pdoCurrentIndex: pdoObj.value.pdoCurrentIndex,
            // indexNavMobile: indexNav.value,
            // changeBool: changeBool.value,
            // programList: programList.value,
            // bool: delBool.value,
            // programItemList: programItemList.value,
            // usbList: usbList.value,
            // onRefreshData: (params) => handleListEvent(params),
            // onSendData: (params) => sendProgramItem(params)
        };  
    default:
        return {};
  }
})

/* 手机端模式, 显示设备的电量 */
const getPercentage = computed(() => {
    return parseInt(workState.value.percentage * 14) / 100;
})


/* 设备实际页面 tab button 被选中宽度 0.6，其余平分剩下的 0.4 */
const otherFlex = computed(() => {
  const n = buttons.value.length
  return n > 1 ? 0.4 / (n - 1) : 1
})

/* 设备实际页面 tab button 标题 */
const getCurrentTabTitle = computed(() => {
    if (activeIndex.value == 0) {
        if (workState.value.model == 0) {
            return 'regulatedDCPowerTitle';
        } else if (workState.value.model == 1) {
            return 'programDCPowerTitle';
        } else if (workState.value.model == 2) {
            return 'usbPDSrc';
        } else if (workState.value.model == 3) {
            return 'chargerNav';
        }
    } else if (activeIndex.value == 1) {
        return 'settingNav';
    } else if (activeIndex.value == 2) {
        return 'editPreset';
    }
})


/* 设备绑定页面状态栏显示的 logo 图像  */
const getDeviceLogo = computed(() => {
    console.log("isConnected: ", isConnected.value,",当前设备名称: ", currentDeviceInfo.value.name)
    return isConnected.value && currentDeviceInfo.value.name != '' ? `${currentDeviceInfo.value.name}.svg` : 'MP305.svg';
})

/* 设备绑定页面状态栏显示的语言  */
const currentLang = computed(() => {return locale.value })

/********************************************* 
* function
********************************************/


/** 根据 key 修改 connectSets / connectNewSets，返回是否需要走 C8 */
const applyFieldChange = (key, value) => {
  const s = connectSets.value;
  const model = workState.value.model;

  switch (key) {
    case KEY.SET_VOLTAGE:
      s.setVoltage = value * 100;
      return true;

    case KEY.SET_CURRENT:
      s.setCurrent = Math.round(parseFloat(value) * 1000);
      return true;

    case KEY.REFRESH:
      s.refresh = 1;
      return true;

    case KEY.REMOTE_CON:
      connectNewSets.remoteCon =
        (connectNewSets.remoteCon === 1 || connectNewSets.remoteCon === 2) ? 0 : 2;
        console.log('KEY.REMOTE_CON, ', connectNewSets.remoteCon)
      return true;

    case KEY.PROGRAM_CONTROL:
    case KEY.REAL_CHANGE:
      s[key] = value;
      return true;

    case KEY.UPDATE_BOOL:
    case KEY.SRC_TEST: {
      // 原 filter 副作用改成 reduce，语义更清晰
      s.pdoIndex = srcInfoList.value.reduce(
        (acc, item, i) => acc | ((item.type ? 1 : 0) << i),
        0
      );
      s.updateBool = key === KEY.UPDATE_BOOL ? 1 : 0;
      return true;
    }

    case KEY.OUTPUT:
      if (model === MODEL.PROGRAMMABLE || model === MODEL.PDO) {
        s.output = s.output === 0 ? 1 : 0;
        if (model === MODEL.PROGRAMMABLE) s.programControl = 0;
        else s.updateBool = 0;
        return true;
      }
      break; // 其他 model 落到默认 toggle

    case KEY.BATTERY_TYPE: {
      // model 3 专属；model 3 下其他 key 走普通赋值
      s.batteryType = value.type;
      s.capacityVoltage = value.type !== 5 ? value.voltage * 1000 : value.voltage;
      s.cells = value.type === 5 ? 0 : findCellsOption();
      return true;
    }

    case KEY.MODEL:
      s.model = value;
      return true;

    default:
      break;
  }

  // model 3 下非 output 的普通字段
  if (model === MODEL.CHARGE && key !== KEY.OUTPUT) {
    s[key] = value;
    return true;
  }

  // 兜底 toggle
  s[key] = s[key] === 0 ? 1 : 0;
  return true;
};

/** 从 chargeSets 里按语义找 cells 选项，替代硬编码 [2] */
const findCellsOption = () => {
  const opt = chargeSets.value.find(o => o.key === 'cells' || o.name === 'cells');
  return opt ? opt.optionValue : 0;
};

/** 构造命令包 */
const buildCmd = (key) => {
  const model = workState.value.model;
  const payload = key === KEY.REMOTE_CON ? connectNewSets : connectSets.value;
  switch (model) {
    case MODEL.INFO:         return dpReq.connectCmd(payload);
    case MODEL.PROGRAMMABLE: return dpReq.ProgrammableConnectCmd(payload);
    case MODEL.PDO:          return dpReq.pdoConnectCmd(payload);
    case MODEL.CHARGE:       return dpReq.chargeConnectCmd(payload);
    default:                 return null;
  }
};
/** 发送 + 等待抽成工具 */
const sendAndWait = async (pack, targetCode, timeout = 30000) => {
  if (window.nativeBridge != null) {
    const base64 = btoa(String.fromCharCode.apply(null, pack));
    await window.nativeBridge.sendBleData(base64, 'AF01');
  } else {
    await manager.sendData(pack);
  }
  return waitForSpecificResponse(targetCode, timeout);
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));


/* 接收子组件 currentComponentProps 传递的参数 params */
const changeData = async (params) => {
    const targetCode = codeMap[workState.value.model] ?? null
    const { key, value } = params
    // 中断上一次 C2
    if (abortController) {
        abortController.abort();
        abortController = null;
        reqSendBool = false;
    }
    // 进入时立刻快照，用于失败回滚
    const snapshot = JSON.parse(JSON.stringify(connectSets.value));
    isProcessingC8 = true;
    isProcessingCommand.value = true;   // 统一上锁
    let success = false

    try {
        applyFieldChange(key, value)
        
        // remoteCon 标志
        if (key !== KEY.REMOTE_CON && key !== KEY.MODEL) {
            connectSets.value.remoteCon = 1;
            connectNewSets.remoteCon = 1;
        } else if (key === KEY.MODEL) {
            const rc = connectSets.value.remoteCon === 0 ? 0 : 1;
            connectSets.value.remoteCon = rc;
            connectNewSets.remoteCon = rc;
        }

        const pack = buildCmd(key);
        if (!pack) throw new Error(`未知 model: ${workState.value.model}`);

        // 保留原延迟逻辑
        if ((workState.value.model === MODEL.PROGRAMMABLE
            || workState.value.model === MODEL.PDO) && childPacket) {
            await sleep(200);
        }

        reqSendBool = true;
        await sleep(200);
        success = await sendAndWait(pack, targetCode);
        if (!success) {
            // 回滚到进入前快照（比 connectNewSets 更可靠）
            connectSets.value = snapshot;
        } else {
            if (key === KEY.MODEL && activeIndex.value !== 0) {
                activeIndex.value = 0;
                workState.value.model = value;
            }
        }
    } catch (e) {
        console.log("C8发送失败:", e);
        connectSets.value = snapshot; 
    } finally {
        isProcessingC8 = false;
        reqSendBool = false;
        packUser = null;
        abortController = null;
        isProcessingCommand.value = false;
        if(rollerTimer.value != null){
            clearTimeout(rollerTimer.value)
            rollerTimer.value = null
        }
        // 实时模式：延迟 500ms 再刷新；非实时：立即刷新
        const realChange = connectSets.value.realChange;
        const isRealtime =
        (key === KEY.SET_VOLTAGE && (realChange === REALTIME.VOLTAGE || realChange === REALTIME.BOTH)) ||
        (key === KEY.SET_CURRENT && (realChange === REALTIME.CURRENT || realChange === REALTIME.BOTH));

        if (isRealtime) {
            rollerTimer.value = setTimeout(() => {
                if (window.nativeBridge == null)  {
                     console.log('infocomponent [实时更改], 根据工作状态模式 ', workState.value.model, '查询对应的工作状态循环数据')
                    sendPacketData()
                }
                rollerTimer.value = null;
            }, 500);
        } else if (window.nativeBridge == null) {
            console.log('infocomponent [非实时更改], 根据工作状态模式 ', workState.value.model, '查询对应的工作状态循环数据')
            sendPacketData();
        }
    }
}

const sendProgramItem = async (params) => {
    const { index } = params;
    frequency = 0;
    ProgrammableReadIndex.value = index;
    if (index <= programmableNumber.value) {
        packUser = dpReq.ProgrammableREADCmd(index);
        if (abortController) {
            abortController.abort();
            abortController = null;
            reqSendBool = false;
        }
        // await manager.sendData(packUser);
        if (window.nativeBridge != null) {
            console.log('查询 d8, 第 ', index, '行结果: ', packUser);
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            await window.nativeBridge.setByteArrayOnlyOnceData(base64);
        }else{
            await manager.sendData(packUser);
        }
    }
}

const initChargeOptionValue = (result, type) => {
    let battery = dpModel.chemistryArray[result.batteryType];
    chargeSets.value[1].data = dpModel.chemistryVoltage[battery].lists;
    chargeSets.value[0].optionValue = result.batteryType;
    chargeSets.value[1].optionValue = result.batteryType != 5 ? parseFloat(result.capacityVoltage / 1000).toFixed(2) : parseInt(result.capacityVoltage);
    chargeSets.value[2].optionValue = result.batteryType != 5 ? result.cells : 'Auto';
    chargeSets.value[3].optionValue = parseFloat(result.current / 1000).toFixed(1);
    if (result.batteryType < 3 && chargeSets.value[2].data.length != 6) {
        chargeSets.value[2].data = dpModel.cellsArray;
    } else if (result.batteryType == 3 && chargeSets.value[2].data.length != 8) {
        chargeSets.value[2].data = dpModel.cellsLiFeArray;
    } else if (result.batteryType == 4 && chargeSets.value[2].data.length != 12) {
        chargeSets.value[2].data = dpModel.cellsPbArray;
    }
    if (type == "success") {
        chargeSets.value[4].data[0].value = `${dpModel.chemistryArray[result.prevBatteryType]}   ${result.prevCells}S`;
        chargeSets.value[4].data[1].value = `${parseFloat(result.prevCapacityCurrent).toFixed(2)}  mAh`;
        chargeSets.value[4].data[2].value = `${parseFloat(result.prevEnergy / 1000).toFixed(2)}  Wh`;
        chargeSets.value[4].data[3].value = `${GlobalFunction.secondsToHoursMinutesSeconds(result.prevWorkingTime, 2)}`;
    }
}

const sendSystemData = async (params) => {
    const { key, value } = params;
    if (key == "revert") {
        alertInfo.value = {
            title: 'restoreDialog',
            message: ""
        };
        updateBool.value = 1;
        showModal.value = true;
    } else {
        if (key != 'systemCheck' && systemSets.value['systemCheck'] == 1) {
            systemSets.value['systemCheck'] = 0;
        }
        if (key != 'recover' && systemSets.value['recover'] == 1) {
            systemSets.value['recover'] = 0;
        }
        systemSets.value[key] = value;
        reqSendBool = true;
        packUser = dpReq.systemSetCmd(systemSets.value);
        // await manager.sendData(packUser);
        if (window.nativeBridge != null) {
            console.log('写入系统设置数据 c6');
            var base64 = btoa(String.fromCharCode.apply(null, packUser))
            await window.nativeBridge.sendBleData(base64, "AF01")
        }else{
            await manager.sendData(packUser);
        }
    }
}


/* infocomponent 组件下,根据工作模式 workState.value.model 查询对应的工作状态循环数据 */
const sendPacketData = async () => {
    if (currentDeviceInfo.value.deviceState == BleConnection.Ota) {
        return;
    }
    if (isProcessingC8) {
        console.log("C8处理中，暂停C2发送");
        return;
    }
    if (abortController) {
        abortController.abort();
        abortController = null;
        reqSendBool = false;
    }
    abortController = new AbortController();
    const { signal } = abortController;

    if (!reqSendBool && packUser === null && !ota.value && activeIndex.value === 0) {
        try {
            await new Promise((resolve, reject) => {
                signal.addEventListener('abort', () => reject(new Error("C2被C8中断")));
                const timer = setTimeout(resolve, 100);
                signal.addEventListener('abort', () => clearTimeout(timer));
            });
            reqSendBool = true;
            if (workState.value.model == 0) {
                if (window.nativeBridge != null) {
                    await window.nativeBridge.removeAllByteArrayCycleData()
                    console.log('关闭前面的循环协议,发送 c2')
                    var base64 = btoa(String.fromCharCode.apply(null, dpReq.INFO_DATA))
                    await window.nativeBridge.setByteArrayCycleData(base64)
                }else{
                    // console.count('infocomponent 组件下, 查询 c2 INFO_DATA')
                    await manager.sendData(dpReq.INFO_DATA); 
                }
            } else if (workState.value.model == 1 || workState.value.model == 2) {
                if (window.nativeBridge != null) {
                    await window.nativeBridge.removeAllByteArrayCycleData();
                    console.log('关闭前面的循环协议,发送 de');
                    var base64 = btoa(String.fromCharCode.apply(null, dpReq.ProgrammableInfo_DATA))
                    await window.nativeBridge.setByteArrayCycleData(base64)
                }else{
                    // console.count('infocomponent 组件下, 查询 DE ProgrammableInfo_DATA / PDOInfo')
                    await manager.sendData(dpReq.ProgrammableInfo_DATA);  
                }
            } else if (workState.value.model == 3) {
                if (window.nativeBridge != null) {
                    await window.nativeBridge.removeAllByteArrayCycleData();
                    console.log('关闭前面的循环协议,发送 ec');
                    var base64 = btoa(String.fromCharCode.apply(null, dpReq.ChargeInfo_DATA))
                    await window.nativeBridge.setByteArrayCycleData(base64)
                }else{
                    // console.log('infocomponent 组件下, 查询 EC ChargeInfo_DATA')
                    await manager.sendData(dpReq.ChargeInfo_DATA);  
                }
            }
        } catch (error) {
            console.log("C2处理异常:", error.message);
        } finally {
            if (!isProcessingC8) {
                reqSendBool = false;
                abortController = null;
            }
        }
    }
}


/** 逐个对比 source、target 两边共有的字段,值不一样就把 source 的值赋给 target */
const syncSameProperties = (target, source) => {
    /** 取出 source 的自身可枚举属性名数组 */
    const sourceProps = Object.keys(source)
    sourceProps.forEach(prop => {
        if (target.hasOwnProperty(prop)) {
            const targetValue = target[prop]
            const sourceValue = source[prop]
            if (JSON.stringify(targetValue) !== JSON.stringify(sourceValue)) {
                /** 共享引用 */
                target[prop] = sourceValue
            }
        }
    })
}


/** 带超时的手动可控 Promise
 * 创建一个 Promise，等待 targetCode 命令码响应,最多等 timer 毫秒；
 * 期间如果外部调用了 responseResolver(true)（或调用了 resolve），就算成功；
 * 等到超时还没人 resolve，就自动 resolve(false) */
const waitForSpecificResponse = (targetCode, timer = 6000) => {
    isResponseReceived = false
    responseResolver = null

    return new Promise((resolve) => {
        if (listTimer) {
            clearTimeout(listTimer)
        }
        /* 把 resolve 存到全局，外部收到目标响应时就能通过 responseResolver(true) 提前结束等待 */
        responseResolver = resolve
        /* 超时定时器：timer 毫秒后如果还没收到响应（isResponseReceived 仍为 false），打印超时日志，resolve(false) 结束 Promise */
        listTimer = setTimeout(() => {
            if (!isResponseReceived) {
                console.log(`${targetCode.toString(16).toUpperCase()} response timeout`)
                resolve(false)
            }
        }, timer)
    })
};


/** 加载弹窗 */
// const loadingModal = (title, bool) => {
//     alertInfo.value.title = title;
//     alertInfo.value.message = "";
//     updateBool.value = 5;
//     showModal.value = bool;
// }

/** 点击弹窗确认按钮 */
const handleConfirm = async (bool) => {
    console.log('点击弹窗确认按钮,收到子组件传递的参数:', bool)
    if (!bool) {
        if (updateBool.value == 4) {
            await manager.sendInfoBind();
        } else {
            if ((!supportObj.value.hidBool && !supportObj.value.bleBool)) {
                showModal.value = false;
            } else if (bleBool.value) {
                if (supportObj.value.bleBool) {
                } else {
                    showModal.value = false;
                }
            } else {
                if (supportObj.value.hidBool) {
                } else {
                    showModal.value = false;
                }
            }
        }
    } else {
        if (connectBool.value) {
            console.log('正在进行scan-component的设备绑定事件')
            if (alertInfo.value.title == 'restoreDialog') {
                if (realTime.value) {
                    clearInterval(realTime.value);
                    realTime.value = null;
                }
            }
            updateBool.value = 2;
            currentDeviceInfo.value.deviceState = BleConnection.Ota;
            upOta.downloadFirmware(upOta.matchedFirmware.firmwareUrl);
        } 
    }
}


/** 点击弹窗关闭按钮 */
const closeModal = async () => {
    // console.log('点击弹窗关闭按钮, 当前设备状态: ', currentDeviceInfo.value.deviceState, ',updateBool: ', updateBool.value)
    if (currentDeviceInfo.value.deviceState == BleConnection.Connecting) {
        return;
    } else if (currentDeviceInfo.value.deviceState == BleConnection.Connect) {
        if (updateBool.value == 4) {
            await manager.mainManager.disconnect();
            connectBool.value = false;
            updateBool.value = 0;
            currentDeviceInfo.value.deviceState = BleConnection.Scan;
            alertInfo.value = {
                title: "扫描连接设备",
                message: "请将手机靠近设备\n或者按照设备屏幕上的说明操作!"
            };
        } else {
            showModal.value = false;
        }
    } else if (currentDeviceInfo.value.deviceState == BleConnection.Ota) {
        return;
    } else {
        showModal.value = false;
    }
}

/** 鼠标点击容器时 */
const handleMouseEnter = () => {
  isMouseInContainer.value = true;
}

// 鼠标离开容器时
const handleMouseLeave = () => {
  isMouseInContainer.value = false;
  // // 延迟关闭，避免快速移动鼠标时的闪烁
  setTimeout(() => {
    if (!isMouseInContainer.value) {
      langActive.value = false;
    }
  }, 100);
}

/* 305 页面 tab button 被选中宽度 0.6，其余平分剩下的 0.4 */
function getFlex(id) {
  return activeIndex.value === id ? 0.6 : otherFlex.value
}

/* 305 页面 键盘切换 tab button 事件 */
const moveTab = (dir) => {
    const idx = buttons.value.findIndex(b => b.id === activeIndex.value)
    const next = (idx + dir + buttons.value.length) % buttons.value.length
    activeIndex.value = buttons.value[next].id
}


/* hid 模式,处理包数据中的多余字节 */
const handleOverBytes = (code, values) => {
    let res = (values[1] != 0xAA || (values[1] == 0xAA && values[2] == 0xAA)) ? values.slice(1) : values;
    totalPacket.push(...res);
    let remainLen = (values[1] != 0xAA || (values[1] == 0xAA && values[2] == 0xAA)) ? values[0] : 0;
    let num = Math.floor(totalPacket.length / 62) - 1;
    let len = remainLen == 62 ? num * 62 : ((num - 1) * 62) + remainLen;
    if (totalPacket[3] > totalPacket[0] - 4 && values[4] == code && values[1] == 0xAA) {
        childPacket = true;
    } else if (totalPacket[3] <= totalPacket[0] - 4 + len) {
        totalPacket[0] = totalPacket[0] + len;
        childPacket = false;
    }
}


// const handleChargeTop = (params) => {
//     const { top, isMobile: isMobileParam } = params;
//     if (popHight.value != top) {
//         popHight.value = top;
//     }
//     if (isMobile.value != isMobileParam) {
//         isMobile.value = isMobileParam;
//     }
// }

// const goManual = () => {
//     showModelOmit.value = false;
//     window.open('https://isdt.co/down/pdf/MP305.pdf', '_blank');
// }

// const settingSelect = (bool) => {
//     //接收 setComponent 参数 bool,若为 true, 图标显示由 showModelOmit 控制, 若为false, 图标显示“返回”
//     selectListBool.value = bool;
// }


const handleHardwareInfo = (values) => {
    console.log('收到 e1 回调, bleBool: ', bleBool.value);
    if (bleBool.value) {
        // console.log("前端蓝牙通信模式, isConnected 赋值为 true, 设备页面由 template 控制自动显示")
        isConnected.value = true
    }
    if (bleBool.value && updateBool.value == 4) {
        showModal.value = false;
        updateBool.value = 0;
    }
    let info = new HardwareInfoResp(bleBool.value ? 1 : 5);
    info.parse(values);
    const deviceNameStr = GlobalFunction.bytesToString(info.deviceName);
    const deviceIdStr = GlobalFunction.bytesToString(info.deviceId);
    if (deviceNameStr) {
        currentDeviceInfo.value.name = deviceNameStr;
    } else {
        currentDeviceInfo.value.name = deviceIdStr;
    }
    currentDeviceInfo.value.id = deviceIdStr ||
        info.deviceId.map(b => `0x${b.toString(16).padStart(2, '0')}`).join(', ');
    currentDeviceInfo.value.hardwareVersion =
        `V${info.hardwareMainVersionId}.${info.hardwareSubVersionId}.${info.hardwareMendVersionId}.${info.hardwareLayoutVersionId}`;
    currentDeviceInfo.value.bootVersion =
        `V${info.bootMainVersionId}.${info.bootSubVersionId}.${info.bootMendVersionId}.${info.bootCompileVersionId}`;
    if (bleBool.value) {
        currentDeviceInfo.value.appVersion =
            `V${info.bleMainHardwareVersion}.${info.bleSubHardwareVersion}.${info.bleMainSoftwareVersion}.${info.bleSubSoftwareVersion}`;
    } else {
        currentDeviceInfo.value.appVersion =
            `V${info.appMainVersionId}.${info.appSubVersionId}.${info.appMendVersionId}.${info.appCompileVersionId}`;
    }
    if ((info.appMainVersionId === 0 && info.appSubVersionId === 0 && info.appMendVersionId === 0 &&
        info.appCompileVersionId === 0 && !bleBool.value) ||
        (info.bleMainHardwareVersion === 0 && info.bleSubHardwareVersion === 0 && info.bleMainSoftwareVersion === 0 &&
            info.bleSubSoftwareVersion === 0 && bleBool.value)) {
        if (otaManager) {
            otaManager.boot = true;
            console.log("检测到App版本全为0，设置boot = true", "info");
        }
    } else {
        if (otaManager) {
            otaManager.boot = false;
        }
    }
    if (upOta) {
        upOta.loadDeviceImageFromFirmwareList()
        upOta.checkUpgradeAvailability()
        if(bleBool.value && updateBool.value == 0){
            setTimeout(() => { 
                console.log('upOta 为 true, 弹窗为 false ')
                showModal.value = false
            }, 1000)
        }
    }

    //更新充电页面的电流范围
    dpModel.updateMaxChargeSettingCurrent(currentDeviceInfo.value.name == 'MP3010B' ? 10.0 : 5.0)


    if (window.nativeBridge != null) {
        var base64 = btoa(String.fromCharCode.apply(null, dpReq.SEARCH_DATA))
        window.nativeBridge.setByteArrayOnlyOnceData(base64)
    }else{
        manager.sendData(dpReq.SEARCH_DATA);
    }
}

const handleDPState = (values, indexRef) => {
    let c5data = new DPStateResp(indexRef);
    c5data.parse(values);
    c5data.stateInfo.systemCheck = systemSets.value.systemCheck;
    c5data.stateInfo.recover = systemSets.value.recover;
    systemSets.value = c5data.stateInfo;
    systemNewSets = systemSets.value;
    if (activeIndex.value == 0) {
        if (window.nativeBridge != null) {
            console.log('c5 得到 ble data, 发送 c2 ', indexRef);
            var base64 = btoa(String.fromCharCode.apply(null, dpReq.INFO_DATA));
            window.nativeBridge.setByteArrayCycleData(base64);
        }else{
            console.log('c5 回调, 查询 c2')
            manager.sendData(dpReq.INFO_DATA);  
        }
    }
    reqSendBool = false;
}

const handleDP3005State = (values, indexRef) => {
    let resp = new DP3005Resp(indexRef);
    resp.parse(values);
    workState.value = resp;
    reqSendBool = false;
    if (packUser == null) {
        syncSameProperties(connectSets.value, workState.value)
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value))

        if (window.nativeBridge != null) {
            // console.log('c3 得到 ble data: ');
        }else{
            // console.count('c3 回调, infocomponent 组件下,根据工作模式 workState.model 查询对应的工作状态循环数据')
            sendPacketData();  
        }
    }
}

const handleC7 = (values, addressId) => {
    if (values[addressId + 1] === 0) {
        systemNewSets = systemSets.value;
        //console.log('c7 回应: 成功', selectListBool.value);
    } else {
        systemSets.value = systemNewSets;
    }
    reqSendBool = false;
    packUser = null;
}

const handleC9 = (values, addressId) => {
    if (values[addressId + 1] == 0) {
        connectSets.value['remoteCon'] = connectNewSets['remoteCon'];
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        console.log('c9 远程设置成功, ', activeIndex.value, workState.value.model);

    } else if (values[addressId + 1] == 1) {
        connectSets.value['remoteCon'] = 0;
        connectNewSets['remoteCon'] = 0;
    } else {
        if (connectNewSets['remoteCon'] != 1) {
            connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        } else {
            connectSets.value = JSON.parse(JSON.stringify(connectNewSets));
        }
    }
    if (workState.value.model == 0) {
        connectSets.value['refresh'] = 0;
    }
    reqSendBool = false;
    packUser = null;
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
}

const handleD1 = (values, indexRef) => {
    let pdoResp = new PDOResp(indexRef);
    pdoResp.parse(values);
    if (activeIndex.value == 0) {
        srcInfoList.value = pdoResp.pdoList;
        pdoObj.value.pdoTitle = pdoResp.pdoName;
        pdoObj.value.pdoPower = pdoResp.pdoPower;
        packUser = null;

        if (window.nativeBridge != null) {
            console.log('d1 收到');
        }else{
            console.count('d1 回调, 恢复查询 DE Info_DATA')
            sendPacketData();
        }
    } else { 
        let usbItem = {
            id: pdoResp.pdoId,          
            name: pdoResp.pdoName,
            power: pdoResp.pdoPower,
            number: pdoResp.pdoNumber,
            items: pdoResp.pdoList,
        };
        let exitIndex = usbList.value.findIndex(item => item.id == usbItem.id);
        if (exitIndex == -1) {
            usbList.value = [...usbList.value, usbItem];
        } else {
            if (JSON.stringify(usbList.value[exitIndex].items) !== JSON.stringify(pdoResp.pdoList)) {
                usbList.value[exitIndex].items = pdoResp.pdoList;
            }
        }
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(true);
        }
        reqSendBool = false;
        packUser = null;
    }
}

const handleD3 = (values,addressId) => {
    if (values[addressId + 1] === 0) {
        console.log('d3 设置成功');
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(true);
        }
    } else {
        isResponseReceived = true;
        console.log('d3 设置失败');
        if (responseResolver) {
            responseResolver(false);
        }
    }
    packUser = null;
}


const handleD5 = (values, indexRef) => {
    if (!bleBool.value) {
        handleOverBytes(0xD5, values);
    } else {
        totalPacket = values;
    }
    if (!childPacket) {
        let searchResp = new ProgrammableSearchResp(indexRef);
        searchResp.parse(totalPacket);
        if(programList.value.length <= searchResp.ProgrammableList.length){
            programList.value = [...searchResp.ProgrammableList];
        }
        console.log("0xD5, 输出数据数量:", programList.value.length);

        programmableNumber.value = searchResp.listNumber;
        totalPacket = [];
    }
    packUser = null;
}

const handleD7 = (values,addressId) => {
    if (values[addressId + 1] === 0) {
        console.log("0xD7 success");
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(true);
        }
    } else {
        console.log("0xD7 fail");
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(false);
        }
    }
    packUser = null;
}

const handleD9 = (values, indexRef) => {
    if (!bleBool.value) {
        handleOverBytes(0xD9, values);
    } else {
        totalPacket = values;
    }
    let lenBool = ProgrammableReadIndex.value > programList.value.length || ProgrammableReadIndex.value == 0;
    let len = activeIndex.value == 0 || lenBool ? programCurrentObj.value.length : programList.value[ProgrammableReadIndex.value - 1].num;
    if (!childPacket) {
        /* 当len大于10时,会按照每次10个数据的频率接收到回调里的数据,直到接收完 */
        let respLength = 0;
        let readResp = frequency == 0 ? new ProgrammableOutputResp(indexRef) : currentReadResp;
        currentReadResp = readResp;
        if (len - (frequency * 10) > 10) {
            respLength = 10;
            frequency = frequency + 1;
        } else {
            respLength = len - (frequency * 10);
            frequency = 0;
        }
        readResp.parse(respLength, totalPacket);
        totalPacket = [];
        if (activeIndex.value == 0) {
            programCurrentList.value = [...readResp.ProgrammableDatas];
            packUser = null
            if (window.nativeBridge != null) {
                console.log('d9 收到');
            }else{
                console.count('d9 回调, 恢复查询 DE Info_DATA')
                sendPacketData();
            }
        } else {
            programItemList.value = [...readResp.ProgrammableDatas];
        }
    }
    packUser = null;
}

const handleDB = (values,addressId) => {
    if (values[addressId + 1] === 0) {
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(true);
        }
    } else if (values[addressId + 1] == 0x01) {
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(true);
        }
    } else {
        isResponseReceived = true;
        if (responseResolver) {
            responseResolver(false);
        }
    }
    packUser = null;
}

const handleDD = (values,addressId) => {
    programCurrentObj.value = {
        index: values[addressId + 1] & 0xFF,
        length: values[addressId + 2] & 0xFF,
    };
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    if (activeIndex.value == 0) {
        packUser = dpReq.ProgrammableREADCmd(programCurrentObj.value.index);
        if (window.nativeBridge != null) {
            console.log('查询 d8 ', packUser);
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            window.nativeBridge.setByteArrayOnlyOnceData(base64);
        }else{
            manager.sendData(packUser);
        }
    }
}

const handleDF = (values, indexRef) => {
    if (!bleBool.value) {
        handleOverBytes(0xDF, values);
    } else {
        totalPacket = values;
    }
    if (!childPacket) {
        let programResp = new ProgramResp(indexRef);
        programResp.parse(totalPacket);
        workState.value = programResp;
        syncSameProperties(connectSets.value, workState.value);
        totalPacket = [];
        if (packUser == null) {
            connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
            if (window.nativeBridge != null) {
                //console.log('df 得到 ble data: ', indexRef, programResp);
            }else{
                // console.count('df 回调, infocomponent 组件下,根据工作模式 workState.model 查询对应的工作状态循环数据')
                sendPacketData();  
            }
        }
    }
}

const handleE3 = (values,addressId) => {
    if (values[addressId + 1] == 0) {
        connectSets.value['remoteCon'] = connectNewSets['remoteCon'];
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        console.log('e3 远程设置成功, ', activeIndex.value, workState.value.model);
    } else if (values[addressId + 1] == 1) {
        connectSets.value['remoteCon'] = 0;
        connectNewSets['remoteCon'] = 0;
    } else {
        if (connectNewSets['remoteCon'] != 1) {
            connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        } else {
            connectSets.value = JSON.parse(JSON.stringify(connectNewSets));
        }
    }
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    packUser = null;
}

const handleE5 = (values,addressId) => {
    if (abortController) {
        abortController.abort();
        abortController = null;
        reqSendBool = false;
    }
    pdoObj.value.pdoCurrentIndex = values[addressId + 1] & 0xFF;
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    if (activeIndex.value == 0) {
        packUser = dpReq.pdoSearchCmd(pdoObj.value.pdoCurrentIndex);
        // manager.sendData(packUser);
        if (window.nativeBridge != null) {
            console.log('查询 d0 ', packUser);
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            window.nativeBridge.setByteArrayOnlyOnceData(base64);
        }else{
            manager.sendData(packUser);
        }
    }
}


const handleE9 = (values,addressId) => {
    if (values[addressId + 1] == 0) {
        connectSets.value['remoteCon'] = connectNewSets['remoteCon'];
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        console.log('e9 远程设置成功, ', activeIndex.value, workState.value.model);
    } else if (values[addressId + 1] == 1) {
        connectSets.value['remoteCon'] = 0;
        connectNewSets['remoteCon'] = 0;
    } else {
        if (connectNewSets['remoteCon'] != 1) {
            connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        } else {
            if (connectSets.value.pdoIndex != connectNewSets.pdoIndex) {
                for (let i = 0; i < srcInfoList.value.length; i++) {
                    let srcBool = ((connectNewSets.pdoIndex >> (i)) & 0x01) == 1;
                    if (srcInfoList.value[i].type != srcBool) {
                        srcInfoList.value[i].type = srcBool;
                    }
                }
            }
            connectSets.value = JSON.parse(JSON.stringify(connectNewSets));
        }
    }
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    packUser = null;
}

const handleEB = (values, indexRef) => {
    let chargeSetResp = new ChargeInfoResp(indexRef);
    chargeSetResp.parse(values);
    syncSameProperties(connectSets.value, chargeSetResp);
    connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
    initChargeOptionValue(chargeSetResp, 'success');
    packUser = null;
    if (window.nativeBridge != null) {
        console.log('0xEb 收到');
    }else{
        console.count('EB 回调, 恢复查询 EC Info_DATA')
        sendPacketData();
    }
}

const handleED = (values, indexRef) => {
    let chargeResp = new ChargeResp(indexRef);
    chargeResp.parse(values);
    let isWave = workState.value.isWave;
    workState.value = chargeResp;
    connectSets.value['output'] = workState.value['output'];
    connectSets.value['model'] = workState.value['model'];
    connectNewSets['output'] = workState.value['output'];
    connectNewSets['model'] = workState.value['model'];
    workState.value.isWave = isWave;
    if (packUser == null) {
        if (window.nativeBridge != null) {
            // console.log('ed 得到 ble data: ');
        }else{
            // console.count('ED 回调, infocomponent 组件下,根据工作模式 workState.model 查询对应的工作状态循环数据')
            sendPacketData();  
        }
    }
}

const handleEF = (values,addressId) => {
    if (values[addressId + 1] == 0) {
        connectSets.value['remoteCon'] = connectNewSets['remoteCon'];
        connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        console.log('ef 远程设置成功, ', activeIndex.value, workState.value.model);
    } else if (values[addressId + 1] == 1) {
        connectSets.value['remoteCon'] = 0;
        connectNewSets['remoteCon'] = 0;
    } else {
        if (connectNewSets['remoteCon'] != 1) {
            connectNewSets = JSON.parse(JSON.stringify(connectSets.value));
        } else {
            connectSets.value = JSON.parse(JSON.stringify(connectNewSets));
            initChargeOptionValue(connectSets.value, 'fail');
        }
    }
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    packUser = null;
}

const handleA3 = async () => {
    console.log('收到A3 回调')
    isResponseReceived = true;
    if (responseResolver) {
        responseResolver(true);
    }
    packUser = null
}


const handle19 = (values, addressId) => {
    console.log('收到19 回调:', values ,',其中(0x00:绑或连接成功  0xFF:绑定失败或拒绝连接    2:清除其他设备连接信息成功)')
    if (values[addressId + 1] == 0)
    {
        console.log('绑定或连接成功, 关闭‘等待设备绑定’弹窗')
        showModal.value = false
    }

    if (values[addressId + 1] == 255 && manager.mainManager.bindingArray != 0) {
        console.log('绑定失败或拒绝连接,重新绑定')
        updateBool.value = 4
        alertInfo.value = {
            title: "rebind",
            message: ""
        };
        showModal.value = true
    }
}

const handledefault = (values, childPacket,addressId) => {
    console.log('values[addressId] ', childPacket, values[addressId]);
    console.log(`未知数据类型: ${values[4]?.toString(16)}`, "info");
    if (values[4]?.toString(16) == "d4") {
        packUser = dpReq.Programmable_DATA
        if (window.nativeBridge != null) {
            console.log('未知数据类型中含d4, 查询 d4 ', packUser);
            var base64 = btoa(String.fromCharCode.apply(null, packUser));
            window.nativeBridge.setByteArrayOnlyOnceData(base64);
        }else{
            manager.sendData(packUser);
        }
    }
    packUser = null;
}

/* 接收设备回调数据 */
const displayReceivedData = (data) => {
    const { data: datas, addressId } = data;
    let values = [];
    let prevIsAA = false;
    if (bleBool.value) {
        values = datas;
    } else {
        // console.log('有线连接,  过滤连续的0xAA（只保留第一个）')
        for (const value of datas) {
            const currentIsAA = value === 0xAA;
            if (!(currentIsAA && prevIsAA)) {
                values.push(value);
            } else {
                values[0] = values[0] - 1;
            }
            prevIsAA = currentIsAA;
        }
    }
    try {
        if (values.length > (bleBool.value ? 1 : 4) || childPacket) {
            const indexRef = bleBool.value ? 2 : 5; //过滤连续的0xAA,实际数据索引
            const cmd = childPacket || values[addressId];
            
            switch (cmd) {
                case 0xE1: handleHardwareInfo(values); break;
                case 0xC5: handleDPState(values, indexRef); break;
                case 0xC3: handleDP3005State(values, indexRef); break;
                case 0xC7: handleC7(values,addressId);break;
                case 0xC9: handleC9(values,addressId);break;
                case 0xD1: handleD1(values, indexRef); break;
                case 0xD3: handleD3(values,addressId);break;
                case 0xD5:
                case true && totalPacket[4] == 0xD5:
                            handleD5(values, indexRef);break;
                case 0xD7: handleD7(values,addressId);  break;
                case 0xD9:
                case true && totalPacket[4] == 0xD9:
                            handleD9(values, indexRef);break;
                case 0xDB: handleDB(values,addressId);break;
                case 0xDD: handleDD(values,addressId);break;
                case 0xDF:
                case true && totalPacket[4] == 0xDF:
                            handleDF(values, indexRef);break;
                case 0xE3: handleE3(values,addressId);break;
                case 0xE5: handleE5(values,addressId);break;  
                case 0xE9: handleE9(values,addressId);break; 
                case 0xEB: handleEB(values,indexRef);break; 
                case 0xED: handleED(values,indexRef);break;
                case 0xEF: handleEF(values,addressId);break; 
                case 0xA3: handleA3();break; 
                case 0x19: handle19(values, addressId);break;
                default: handledefault(values, childPacket,addressId); break; 
            }
        }
    } catch (e) {
        console.log(`硬件信息解析错误：${e.message}`, "error");
    }
}

/** 更新弹窗进度 */
const updateProgressBar = (current, total) => {
    if (total === 0) return;
    const preciseProgress = Math.min(100, Math.round((current / total) * 100));
    const shouldUpdate = Math.abs(preciseProgress - progress.value) >= 1 || preciseProgress === 100;
    if (shouldUpdate) {
        progress.value = preciseProgress;
    }
}

/** 重置弹窗进度 */
const resetProgressBar = () => {
    progress.value = 0;
}

/** 重置参数 */
const resetParams = () => {
    if (otaManager) {
        otaManager.boot = false;
        otaManager.writeBit = 0;
    }
    currentDeviceInfo.value.deviceState = BleConnection.Connect;
    ota.value = false;
    updateBool.value = 0;
    packUser = null;
    resetProgressBar();
}

/** 重置全部 */
const resetAll = () => {
    console.log("重置全部, isConnected 赋值为 false")
    isConnected.value = false;
    resetParams();
};

/** 升级响应,发送跳转到boot状态的数据 */
const startSendOta = async () => {
    if (abortController) {
        abortController.abort();
        abortController = null;
        reqSendBool = false;
    }
    await manager.sendData(manager.cmd.BOOT_DATA);
};


/** 通信管理者的设置事件回调 */
const initData = () => {
    const commonCallbacks = {
        onConnecting: (bool, error) => {
            if (bool) {
                showModal.value = true;
                currentDeviceInfo.value.deviceState = BleConnection.Connecting;
                alertInfo.value = {
                    title: "connectingTitle",
                    message: "connectingMessage"
                };
            } else {
                showModal.value = error.code != 8;
                connectBool.value = false;
                currentDeviceInfo.value.deviceState = BleConnection.Scan;
                alertInfo.value = {
                    title: error.code == 8 ? "noSelectDevice" : error.message,
                    message: ""
                };
            }
        },
        onConnected: async (deviceInfo) => {
            if (deviceInfo.productName.indexOf("MP305B") != -1 || deviceInfo.productName.indexOf("MP305A") != -1 
                || deviceInfo.productName.indexOf("MP3010B") != -1) {           
                    console.log('initdata() => connect:', deviceInfo.productName)    
                // 使用 composable 创建 OTA 上下文
                const context = createOtaContext(proxy, {
                    showModal,
                    alertInfo,
                    updateBool,
                    ota,
                    currentDeviceInfo,
                    parsedFirmware,
                    bleBool,
                }, {
                    updateProgressBar,
                    resetParams,
                    sendPacketData,
                    startSendOta
                });
            
                // otaManager = new OtaResp(context, bleBool.value)
                // upOta = new UpdateOta(context)
                // upOta.manager = manager
                // await upOta.loadFirmwareList(false, upOta.deviceClassify[0])
                currentDeviceInfo.value.deviceState = BleConnection.Connect
                if (!bleBool.value) {
                    console.log("前端 hid 通信模式, isConnected 赋值为 true, 设备页面由 template 控制自动显示")
                    isConnected.value = true;
                }

                alertInfo.value = {
                    title: bleBool.value ? "bindTip" : "connectSuccess",
                    message: ""
                }
                if (!ota.value) {
                    setTimeout(() => {
                        console.log('发送绑定命令,', bleBool.value,'(无线连接显示绑定弹窗, 有线连接不显示绑定弹窗)')
                        showModal.value = bleBool.value
                        manager.sendInfoBind()
                    }, 1000);
                } else {
                    if (parsedFirmware.value !== null) {
                        manager.sendData(manager.cmd.eraseAppCmd(parsedFirmware.value.appStorageOffset, parsedFirmware.value.appSize));
                        updateProgressBar(0, parsedFirmware.value.firmwareData.length);
                    }
                }
            }
        },
        onDisconnected: (bool) => {
            if (bool) {
                console.log("设备已断联, isConnected 赋值为 false")
                isConnected.value = false;
                connectBool.value = false;
                resetParams();
                alertInfo.value = {
                    title: "disconnectTitle",
                    message: "disconnectMessage"
                };
                showModal.value = true;
                workState.value = new DP3005Resp(bleBool.value ? 2 : 5);
                console.log('initdata() => workState.value:',new DP3005Resp())
                console.log('initdata() => workState.value:', workState.value)
                activeIndex.value = 0
                packUser = null
            } else {
                resetProgressBar()
            }
        },
        onDataReceived: (data) => {
            if (updateBool.value == 3) {
                console.log('initdata() => received data, 下载更新: ', data)
                // const { reportId, data: values, timestamp, delta, addressId } = data;
                // otaManager.otaParse(values, manager, addressId);
            } else {
                // console.log('initdata() => 收到 data: ', data)
                displayReceivedData(data);
            }
        },
        onLog: (message, type) => {
            alertInfo.value = {
                title: message,
                message: ""
            };
        }
    }
    manager.setCallbacks(commonCallbacks)
}


/* scan-component 事件: 内部传参 bleBoolParam, true代表无线连接,false代表有线连接
*  父组件根据参数 bleBoolParam 处理设备通信
*/
const initConnect = async (bleBoolParam) => {
    bleBool.value = bleBoolParam;
    if (!supportObj.value.hidBool && !bleBoolParam) {
        showModal.value = true;
        alertInfo.value.title = "";
        alertInfo.value.message = 'noSupportHid';
    } else if (!supportObj.value.bleBool && bleBoolParam) {
        showModal.value = true;
        alertInfo.value.title = "";
        alertInfo.value.message = 'noSupportBle';
    } else {
        try {
            console.log('当前的通信连接方式是(true代表无线连接,false代表有线连接):', bleBoolParam)
            dpReq.bleBool = bleBoolParam       // 决定查询命令走哪套协议,true-蓝牙协议,false-hid协议
            manager = new Manager(bleBoolParam)    //根据bleBoolParam 赋值当前是蓝牙通信管理者还是 hid 通信管理者
            connectBool.value = true
            initData()
            await manager.connect("0000MP30")
        } catch (e) {
            alert(e)
        }
    }
}

/* 设备绑定页面的 head-component 事件: 更换当前组件的翻译,会先执行 head-component 组件内部事件,再执行以下内容
*  设备页面的 head-component 事件: 更换当前组件的翻译
*/
const handleLanguage = async (lang) => {
    if (isConnected.value) {
        //更改前端翻译
        locale.value = lang
        isMouseInContainer.value = false

        // 延迟关闭，避免快速移动鼠标时的闪烁
        setTimeout(() => {
            if (!isMouseInContainer.value) {
                langActive.value = false;
            }
        }, 100);

        //更改设备翻译
        try {
            isProcessingC8 = true;
            let isConnectSuccess = false;
            if (abortController) {
                abortController.abort();
                abortController = null;
                reqSendBool = false;
            }
            packUser = dpReq.setLanguage(lang == 'zh-CN' ? 1 : 0);
            let sendPackUser = packUser;
            reqSendBool = true;
            await new Promise(resolve => setTimeout(resolve, 200));
            await manager.sendData(sendPackUser);
            isConnectSuccess = await waitForSpecificResponse(0xA3, 2000);
            console.log('等待 A3 回调:',isConnectSuccess)
        } catch (e) {
            console.log("setlang error", e);
        } finally {
            isProcessingC8 = false
            reqSendBool = false
            packUser = null
            abortController = null
            console.count('A3 回调结束, 若在infocomponent 组件下,根据工作模式 workstatus.model 查询对应的工作状态循环数据')
            sendPacketData()
        }
    }

}

/* head-component 事件: 返回主页,重新选择待绑定的设备 */
const goBackWebLink = async () => {
    if (isMobile.value) {
        console.log('移动端返回事件, 当前 currentTab', activeIndex.value);
        if (window.nativeBridge != null) {
            if (activeIndex.value == 0) {
                window.nativeBridge.backToHome();
            }else if (activeIndex.value == 2) {
                if (!selectListBool) {
                    selectListBool.value = true;
                    // console.log('设置页面 次列表 -> 主列表');
                }else {
                    activeIndex.value = 0
                    // console.log('设置页面 主列表 -> 工作页面: ', workState.value.model);
                }
              
            }else if (activeIndex.value == 1) {
                activeIndex.value = 0;
                console.log('预设值页面 主列表 -> 工作页面, workState.value, indexNav.value', workState.value.model, indexNav.value);
                // console.log('可编程列表 ', controlNumber.value);
            }
        }
    }else{
        if (!isMobile.value && !connectBool.value || (manager == null)) {
            console.log('返回主页, ', manager)
            router.push('/');
        } else {
            console.log('断联后返回主页, 语言: ', currentLang.value)
            manager.autoConnect = true;
            await manager.disconnect(false);
            resetAll();
            router.replace('/');
        }
    }
}

/* 根据导航栏获取当前语言是什么 */
const getLanguage = () => {
    const savedLang = locale.value 
    let systemlang = navigator.language || navigator.browserLanguage || navigator.userLanguage
    if (savedLang != systemlang) {
        console.log('用户显式选过的语言 locale:', savedLang) 
        proxy.$i18n.locale = savedLang                 
        return
    }
    console.log('获取系统默认语言 navigator.language: ', systemlang)
    proxy.$i18n.locale = systemlang
    
}

/* 判断是手机端桥接到前端模式,还是纯前端模式 */
const init = async () => {
    getLanguage()
    // script.js 已通过 import 加载并执行
    // ==============================================
    // 这里一定是 script.js 加载完成后才会运行！
    // ==============================================
    if (window.nativeBridge) {
        console.log("✅ 原生桥接模式, isConnected 赋值为 true, 设备页面由 template 控制自动显示")
        isConnected.value = true
    } else {
        console.log("🔍 浏览器模式")
        isConnected.value = true
    }
}

init()

</script>

<style scoped>
/* 全局 border-box: width/height 包含 content + padding + border*/
*, *::before, *::after {
    box-sizing: border-box;
}

.loading-spinner {
    position: absolute;
    right: 20%;
    top: 50%;
    transform: translateY(-50%);
    width: 20px;
    height: 20px;
    border: 2px solid rgba(255, 255, 255, 0.2);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: loading-rotate 1s linear infinite;
}
.mp305a-spinner {
  right: 20px;   
}
/* 关键：定义旋转动画 */
@keyframes loading-rotate {
  from {
    transform: translateY(-50%) rotate(0deg);
  }
  to {
    transform: translateY(-50%) rotate(360deg);
  }
}
.bg{
    height: 100%;
    background-color: #ffffff;
    display: flex;
    flex-direction: column;
    row-gap: 4px;
}
/* ---------- header：三列 grid ---------- */
.header {
  --header-bg: #f2f2f2;
  --tab-idle-bg: #e6e6e6;
  --tab-idle-fg: #666;
  --tab-active-bg: #bfbfbf;
  --tab-active-fg: #000;
  --gap: 8px;
  --edge-padding: 16px;           /* 左右各 16px 间距 */

  background-color: var(--header-bg);
  flex: 0.93;

  display: grid;
  grid-template-columns: auto 1fr auto;   /* 左 auto、中 1fr、右 auto */
  align-items: center;
  column-gap: var(--edge-padding);        /* 元素之间至少 16px */
  padding: 0 var(--edge-padding);         /* 左/右边缘 16px */
}

/* ---------- logo：靠左 ---------- */
.header-logo {
  justify-self: start;
  height: 23px;
  width: auto;
  object-fit: contain;
  cursor: pointer;
  flex-shrink: 0;
}
.header-badge {
  height: 22px;
  width: auto;
  object-fit: contain;
  flex-shrink: 0;
}
/* ---------- language-con：靠右 ---------- */
.language-con {
  justify-self: end;
  position: relative;                 /* ← 从 absolute 改回 relative */
  width: 7.5vw;
  min-width: 140px;
  text-align: center;
  border-radius: .5vw;
  padding: 2px 0;
  display: flex;
  justify-content: center;
  align-items: center;
  column-gap: max(.5vw, 5px);
  cursor: pointer;
}

.language-icon{
    width: 25px;
    height: 25px;
    /*margin: 0 auto;*/
    background-color: #A5A5A5; 
    -webkit-mask-image: url("@/assets/image/mp305/language.svg");
    mask-image: url("@/assets/image/mp305/language.svg"); 
}

/* 下拉 ul 仍然绝对定位，以 .language-con 为基准 */
.language-con ul {
  position: absolute;
  width: 100%;
  top: 31px;
  left: 0;
  color: #999;
  font-size: 16px;
  background-color: #fff;
  border-radius: .5vw;
  z-index: 9;
}

.language-con li {
    list-style: none;
    height: 29px;
    line-height: 29px;
    text-align: center;
}
.language-con li:first-child {
    border-top-left-radius: .5vw;
    border-top-right-radius: .5vw;
}
.language-con li:last-child {
    border-bottom-left-radius: .5vw;
    border-bottom-right-radius: .5vw;
}
.language-con li:not(:last-child)::after{
    content:'';
    display: block;
    width: 100%;
    height: 1px;
    background-color: #d9d9d9;
}
.language-con-active{
    background-color: #fff;
}
.language-con-active .language-icon{
    background-color: #999; 
}

.language-con-active .lang-active{
    background-color: #FFA600;
    color: #000;
}
.language-con-active ul:hover .lang-active{
    background-color: #FFF;
    color: #999;
}

.language-con-active li:hover{
    background-color: #FFA600!important;
    color: #000!important;
}

/* ---------- btn-group：居中 ---------- */
.btn-group {
  height: 100%;
  justify-self: center;
  width: clamp(240px, 30vw, 400px);  
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.tab-btn {
  height: 60%;
  flex: 0 1 0;                     /* basis=0，宽度完全由内联 flexGrow 决定 */
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 8px;
  border: none;
  border-radius: 4px;
  background-color: var(--tab-idle-bg);
  color: var(--tab-idle-fg);
  font-family: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  transition: flex-grow 0.25s ease, background-color 0.2s, color 0.2s;
}

/* 鼠标点击：去掉焦点边框 */
.tab-btn:focus:not(:focus-visible) {
  outline: none;
}
/* 只在键盘导航时显示，鼠标点击不显示,但焦点不等于“选中”
    鼠标点击确认焦点,左右方向键切换选中,按下 enter 键跳到焦点处 */
.tab-btn:focus-visible {
  outline: 2px solid #ffa600;
  outline-offset: 1px;
}

.tab-btn .label {
  white-space: nowrap;
  animation: fadeIn 0.2s ease;
}

.tab-btn.active {
  background-color: var(--tab-active-bg);
  color: var(--tab-active-fg);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-4px); }
  to   { opacity: 1; transform: translateX(0); }
}


 /* 等价于 flex: 1 1 0%，占据剩余全部空间 */
.body{
    flex: 8.7;              
    background-color: #f2f2f2;
    padding: 16px;
    display: flex;             
    flex-direction: column;
    overflow: hidden;           /* 防止 body 自己溢出 */
}


.footer{
    background-color: #d9d9d9;
    flex: 0.29;
}
</style>