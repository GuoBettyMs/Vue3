<template> 
    <!-- 模式切换 -->
    <div height="50px" style="
        height: 50px;
        background-color: #ffffff;
    ">
        <div class="btn-group" role="tablist" aria-label="模式切换"
            @keydown.left.prevent="moveTab(-1, workState.model)"
            @keydown.right.prevent="moveTab(1, workState.model)">
            <button
            v-for="(btn, index) in navItems"
            :key="btn.key"
            :aria-selected="workState.model === btn.id"
            :class="['tab-btn', { active: workState.model === btn.id }]"
            @click="handleManualRemotecontrol(index, btn.id)"
            >
            <span class="icon" aria-hidden="true">{{ btn.icon }}</span>
            <span class="label">{{ $t(getCurrentTabTitle(btn.id)) }}</span>
            </button>
        </div>
    </div>
    <!-- 具体模式内容 -->
    <div class="body-content-bg">
        <!-- ===== 左侧 60% ===== -->
        <div style="width:60%;display:flex;flex-direction:column;">
            <form style="width:100%;height:100%;">
                <fieldset style="height:100%;margin:0;text-align:center;display:flex;flex-direction:column;row-gap:20px;padding:0px 10px 10px;border:1px solid rgb(217, 217, 217);" >
                    <legend style="padding:8px 12px;color:rgb(217, 217, 217);" >Basic Information</legend>
                    <!-- activeIndex === 3：整个 60% 容器内部换成 ChargerPanel -->
                    <template v-if="workState.model === 3">
                        <keep-alive>
                            <ChargerPanel style="flex:1; min-height:0;" />
                        </keep-alive>

                    </template>
                    <!-- 仅更换占比 5.7 的 div -->
                    <template v-else>
                        <div style="min-height:0;width:100%;flex:5.7 1 0%;display:flex;flex-direction:column;">
                            <keep-alive>
                                <component :is="currentPanel" v-bind="currentPanelProps"/>
                            </keep-alive>
                        </div>

                        <div style="min-height:0;width:100%;flex:4.0 1 0%;display:flex;flex-direction:row;column-gap:20px;" >
                            <div style="height:100%;flex:3;display:flex;flex-direction:column;row-gap:24px;" >
                                <div
                                    v-for="item in basic_infos"
                                    :key="item.name"
                                    class="equipment-item"
                                >
                                    <p class="equipment-value">{{ item.value }}</p>
                                    <p class="equipment-label">{{ item.name }}</p>
                                </div>
                            </div>
                            <div style="height:100%;flex:7;display:flex;flex-direction:column;" >
                                <div style="width:100%;flex:3.15;background-color:#00ff00;display: flex;align-items: center;justify-content: flex-start;font-size: 24px;" >20.00 V</div><div style="width:100%;flex:1.58;margin-top:4px;background-color:#d9d9d9;display: flex;align-items: center;justify-content: flex-start;font-size: 14px;" >V-SET 20.00V</div><div style="width:100%;flex:3.15;background-color:#ffd100;margin-top:9px;display: flex;align-items: center;justify-content: flex-start;font-size: 24px;" >4.000 A</div><div style="width:100%;flex:1.58;margin-top:4px;background-color:#d9d9d9;display: flex;align-items: center;justify-content: flex-start;font-size: 14px;" >I-SET 5.000A</div>
                            </div>
                        </div>
                    </template>
                </fieldset>
            </form>
        </div>
        <!-- ===== 右侧 40% ===== -->
        <div style="width: 40%; display: flex; flex-direction: column;height: 100%;">
            <form class="equipment-form">
                <fieldset class="equipment-fieldset">
                <legend class="equipment-legend">Equipment Information</legend>
                <div
                    v-for="item in equipment_infos"
                    :key="item.name"
                    class="equipment-item"
                >
                    <p class="equipment-value">{{ item.value }}</p>
                    <p class="equipment-label">{{ item.name }}</p>
                </div>
                </fieldset>
            </form>
            <form style="width:100%;flex:4.0 1 0%;">
                <fieldset style="height:100%;margin:0;text-align:center;display:flex;flex-direction:column;row-gap:18px;padding:0px 10px 10px;border:1px solid rgb(217, 217, 217);">
                    <legend style="padding:8px 12px;color:rgb(217, 217, 217);">Control console</legend>
                    <div @click="handleRealData('remoteCon')" class="control-remote-button-normal"
                    :class="{'control-remote-button-active': connectSets.remoteCon != 0}">
                        <img src="@/assets/image/default-bg.jpg" style="width:40px;height:34px;" >
                        <span >{{t(connectSets.remoteCon != 0 ? 'requestDisCon' : 'requestCon')}}</span>
                    </div>
                </fieldset>
            </form>
        </div>
    </div>
</template> 

<script setup>
import { ref, computed, watch, markRaw, onDeactivated, onUnmounted, onMounted, getCurrentInstance } from 'vue'
import { useI18n } from 'vue-i18n'

/***************** 导入: 协议请求/解析 *****************/
import { DPConnectModel, DPStateModel, DPStateResp } from '@/ble/packet/305Resp/dpstateResp.js'
import { DP3005Resp } from '@/ble/packet/305Resp/DP3005Resp.js'

/***************** 导入: UI 渲染 *****************/
import ChargerPanel from '@/components/MP305/panels/ChargerPanel.vue' 
import RegulatedDcPanel from '@/components/MP305/panels/RegulatedDcPanel.vue'
import ProgrammableDcPanel from '@/components/MP305/panels/ProgrammableDcPanel.vue'
import UsbPdPanel from '@/components/MP305/panels/UsbPdPanel.vue'

/***************** 变量: 多语言与通信 *****************/
const { t } = useI18n({ useScope: 'global' })


/***************** 变量: ui *****************/
const currentPanel = ref(markRaw(RegulatedDcPanel))         //当前面板组件
const currentModel = ref(0)                                 // 默认选中 infoComponent 的第一个模式: RegulatedDcPanel
const navItems = ref([
    { id: 0, key: 'a', label: 'Regulated DC Power', icon: '📋', component: RegulatedDcPanel },
    { id: 1, key: 'b', label: 'Programmable DC Power', icon: '📋', component: ProgrammableDcPanel  },
    { id: 2, key: 'c', label: 'USB-C PD-SRC', icon: '📋', component: UsbPdPanel },
    { id: 3, key: 'd', label: 'Charger', icon: '📋', component: ChargerPanel },
])

const basic_infos = ref([
    { name: 'Time',      value: '05:27:37' },
    { name: 'Energy',  value: '0Wh' },
    { name: 'Power',     value: '0w' },
])
const equipment_infos = ref([
    { name: 'Equipment Model',      value: 'model' },
    { name: 'Battery Temperature',  value: '26°C/78°F' },
    { name: 'Firmware Version',     value: 'V1.1.1' },
    { name: 'System Version',       value: 'V1.1.1' },
])
const props = defineProps({
    isMobile:           { type: Boolean, default: false },
    currentDeviceInfo:  { type: Object},                             
    workState:          { type: Object, default: new DP3005Resp() },
    connectSets:        { type: Object,  default: new DPConnectModel() },
    onRefreshData:      Function,
    //   newListItem:    { type: Array,   default: () => [] },   
})

/********************************************* 
* 生命周期
********************************************/

const currentPanelProps = computed(() => {
  switch (props.workState.model) {
    case 0: // RegulatedDcPanel
      return {
        };
    case 1: 
      return {
        };
    case 2:
      return {
        // pdoObj: pdoObj.value,
        // srcInfoList: srcInfoList.value,
      };
    case 3: //Charger
        return {
          // popHight: popHight.value,
          // chargeSets: chargeSets.value,
        };      
    default:
        return {};
  }
})

watch(() => props.workState.model, (newModel) => {
    console.log('设备远程控制, work model 发生变化:  ',newModel, ',前端 info 页面自动切换')
    
    const item = navItems.value.find(i => i.id === newModel)
    if (!item) return
    currentPanel.value = markRaw(item.component)
})


/********************************************* 
* function
********************************************/

/* 传递子组件变化值 */
const handleRealData = (key) => {
    if (key == "setCurrent" || key == "setVoltage") {
        // console.log('处理最终设定值,即将传参到父组件:', customData[key])
        // props.onRefreshData({ key: key, value: customData[key] })
    } else if (key == "realChange") {
        // let realNum = 0
        // realNum |= (realChangeObj.voltageBool ? 1 : 0) & 0xFF
        // realNum |= ((realChangeObj.currentBool ? 1 : 0) & 0xFF) << 1
        // props.onRefreshData({ key: key, value: realNum })
    } else {
        if (key == "remoteCon") {
            console.log('前端请求远程控制或远程断联')
        }
        props.onRefreshData({ key: key, value: "" })
    }
}

/* tab button 标题 */
const getCurrentTabTitle = (id) => {
    if (id == 0) {
        return 'regulatedDCPowerTitle';
    } else if (id == 1) {
        return 'programDCPowerTitle';
    } else if (id == 2) {
        return 'usbPDSrc';
    } else if (id == 3) {
        return 'chargerNav';
    }
}

/* 前端远程控制模式,手动切换模式组件,并向父组件传递参数 */
const handleManualRemotecontrol = (index, id) => {
    // if (props.connectSets.remoteCon === 0) {
    //     console.log('remoteCon 为 0，未进入远程控制，忽略鼠标点击')
    //     return
    // }
    if (props.workState.model === id) {
        console.log('当前工作模式未改变, 忽略鼠标点击')
        return
    }
    const item = navItems.value[index]
    if (!item) return

    console.log('前端远程控制, 鼠标切换模式 → index:', index, 'id:', id, ',并向父组件传递参数')

    // 把""id"传给父组件
    props.onRefreshData({
        key: 'model',
        value: id,      
    })
}

/* 键盘切换 tab button 事件 */
const moveTab = (dir, id) => {
    if (props.connectSets.remoteCon === 0) {
        console.log('remoteCon 为 0，未进入远程控制，忽略键盘切换')
        return
    }
    // 1) 找当前索引（id → index）
    const idx = navItems.value.findIndex(b => b.id === id)
    if (idx === -1) return
    // 2) 循环取下一个索引
    const nextIdx = (idx + dir + navItems.value.length) % navItems.value.length
    if (nextIdx < -1 || nextIdx > 3) return
    const item = navItems.value[nextIdx]
    if (!item) return
    const nextId = item.id

    if (props.workState.model === nextId) {
        console.log('当前工作模式未改变, 忽略键盘切换')
        return
    }
    console.log('前端远程控制, 键盘切换模式 ','id:', id,' -> newid:', nextId, ',并向父组件传递参数')

    // 把""id"传给父组件
    props.onRefreshData({
        key: 'model',
        value: nextId,      
    })

}

</script>

<style scoped>
*, *::before, *::after {
    box-sizing: border-box;
}
/* ---- 颜色集中管理，改主题只改这里 ---- */
.body-content-bg{
    background-color: #ffffff;
    flex: 1;                    /* 关键：占满剩余高度 */
    min-height: 0;              /* 关键：flex 子项默认 min-height:auto，会阻止收缩 */
    overflow-y: auto;           /* 关键：出滚动条 */
    padding: 0px 20px 20px;
    display: flex;
    flex-direction: row;
    column-gap: 20px;

    --eq-border: #d9d9d9;
    --eq-bg-light: #f2f2f2;
    --eq-bg-dark: #d9d9d9;
    --eq-accent: #ffbb00;
    --eq-legend-color: #666;  
    --eq-font-size: 14px;
}
/* ---------- btn-group：居中 ---------- */
.btn-group {
    height: 100%;
    justify-self: center;
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;

    --tab-active-bg: #bfbfbf;
    --tab-active-fg: #000;
    --tab-idle-bg: #e6e6e6;
    --tab-idle-fg: #666;
}

 .tab-btn {
  position: relative;              /* ← 新增：给 ::after 定位 */
  height: 80%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 8px;
  border: none;
  border-radius: 4px;
  /* background-color: var(--tab-idle-bg); */
  background-color: transparent;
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
/* 下划线：默认透明占位，避免选中/取消时布局跳动 */
.tab-btn::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 0;                       
  height: 2px;
  width: 0; 
  border-radius: 1px;
  background-color: transparent;
  transform: translateX(-50%);     /* 从中间展开 */
  transition: width 0.25s ease;
}

.tab-btn:focus {
  outline: none;          /* 所有 focus 先清掉 */
}


/* 选中：下划线亮起 + 文字变色，背景不再变 */
.tab-btn.active {
  color: var(--tab-active-fg);     /* 原来 active 的 fg 保留，用来高亮文字 */
}

.tab-btn.active::after {
  width: calc(100% - 16px); 
  background-color: #ffa600;   /* 或 #ffa600 / var(--tab-active-fg) */
}


.tab-btn .label {
  white-space: nowrap;
  animation: fadeIn 0.2s ease;
}


.equipment-form {
    width: 100%;
    flex: 5.7 1 0%;
    display: flex;
    flex-direction: column;
}


.equipment-fieldset {
  height: 100%;
  margin: 0;
  padding: 0 10px 10px;
  border: 1px solid var(--eq-border);
  text-align: center;
  display: flex;
  flex-direction: column;
  row-gap: 18px;
}

.equipment-legend {
  padding: 8px 12px;
  color: var(--eq-legend-color);
}

/* 每个 item 均分 fieldset 的剩余高度 */
.equipment-item {
  flex: 1;                         
  min-height: 0;                   /* ← 防止内容撑破 */
  display: flex;                  
  flex-direction: column;         
}

/* value：占 70% 高度，金色 */
.equipment-value {
  flex: 7;        
  align-content: center; 
  width: 100%;
  background-color: var(--eq-bg-light);
  font-size: var(--eq-font-size);
  color: var(--eq-accent);
}

/* label：占 30% 高度，灰色 */
.equipment-label {
  flex: 3;
  align-content: center; 
  width: 100%;
  background-color: var(--eq-bg-dark);
  font-size: var(--eq-font-size);
}

.control-remote-button-normal{
    width:100%;
    height:100%;
    background-color:#f1f1f1;
    border:2px solid #000000;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}
.control-remote-button-active{
    background-color: #FFA600;
    color: #000;
}

</style>