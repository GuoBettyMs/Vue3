<template>    
<div class="bg">
<!-- role="tablist" / role="tab" 让屏幕阅读器识别这是 tab 控件；
aria-selected 告诉阅读器哪个是选中态；
aria-label 给按钮组一个名称。 -->
    <div class="header">
        <div class="spacer" />
        <img :src="defaultBg" class="header-logo" alt="logo" />
        <div class="spacer" />

        <div class="btn-group" role="tablist" aria-label="功能切换">
        <button
            v-for="(btn, i) in buttons"
            :key="btn.key"
            type="button"
            role="tab"
            :aria-selected="activeIndex === i"
            :class="['tab-btn', { active: activeIndex === i }]"
            :style="{ flexGrow: getFlex(i) }"
            @click="activeIndex = i"
            @keydown.left.prevent="activeIndex = (activeIndex - 1 + buttons.length) % buttons.length"
            @keydown.right.prevent="activeIndex = (activeIndex + 1) % buttons.length"
        >
            <span class="icon" aria-hidden="true">{{ btn.icon }}</span>
            <span v-if="activeIndex === i" class="label">{{ btn.label }}</span>
        </button>
        </div>

        <div class="spacer" />
        <img :src="defaultBg" class="header-badge" alt="" />
        <div class="spacer" />
    </div>
    <div class="body">
        <div class="body-content-bg">
            <!-- ===== 左侧 60% ===== -->
            <div style="width:60%;display:flex;flex-direction:column;">
                <form style="width:100%;height:100%;">
                    <fieldset style="height:100%;text-align:center;display:flex;flex-direction:column;row-gap:20px;padding:0px 10px 10px;border:1px solid rgb(217, 217, 217);" >
                        <legend style="padding:8px 12px;color:rgb(217, 217, 217);" >Basic Information</legend>
                        <!-- activeIndex === 3：整个 60% 容器内部换成 ChargerPanel -->
                        <template v-if="activeIndex === 3">
                            <keep-alive>
                            <ChargerPanel style="flex:1; min-height:0;" />
                            </keep-alive>
                        </template>
                        <!-- 仅更换占比 5.7 的 div -->
                        <template v-else>
                            <div style="width:100%;flex:5.7 1 0%;display:flex;flex-direction:column;" data-v-7b61818e="">
                                <keep-alive :max="3">
                                    <component :is="currentPanel" v-bind="currentPanelProps"/>
                                </keep-alive>
                            </div>

                            <div style="width:100%;flex:4.3 1 0%;display:flex;flex-direction:row;column-gap:20px;" >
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
            <div style="width: 40%; display: flex; flex-direction: column;">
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
                <form style="width:100%;flex:4.3 1 0%;">
                    <fieldset style="height:100%;text-align:center;display:flex;flex-direction:column;row-gap:18px;padding:0px 10px 10px;border:1px solid rgb(217, 217, 217);">
                        <legend style="padding:8px 12px;color:rgb(217, 217, 217);">Control console</legend>
                        <div style="width:100%;height:100%;background-color:#f1f1f1;border:2px solid #000000;display: flex;flex-direction: column;align-items: center;justify-content: center;" data-v-7b61818e=""><img src="@/assets/image/default-bg.jpg" style="width:40px;height:34px;" ><span > Remote Control </span></div>
                    </fieldset>
                </form>
            </div>
    
        </div>
    </div>


    <div class="footer"></div>
</div>
</template>

<script setup>
import { ref, computed, watch, shallowRef } from 'vue'
import { BleConnection } from '@/utils/constant.js'
import defaultBg from '@/assets/image/default-bg.jpg'
import RegulatedDcPanel from './panels/RegulatedDcPanel.vue'
import ProgrammableDcPanel from './panels/ProgrammableDcPanel.vue'
import UsbPdPanel from './panels/UsbPdPanel.vue'
import ChargerPanel from './panels/ChargerPanel.vue'
import { DP3005Resp } from '@/ble/packet/resp/DP3005Resp.js'

// 当前面板组件（用 shallowRef，避免组件对象被深度代理）
const currentPanel = shallowRef(RegulatedDcPanel)
const activeIndex = ref(1)   // 默认第一个选中
const isMobile = ref(false)
const isConnected = ref(false)
const programBool = ref(false)
const workState = ref(new DP3005Resp())
const eventTag = ref('')
const programCurrentList = ref([
        {
        V: parseFloat(1).toFixed(2),
        A: parseFloat(2).toFixed(3),
        S: 999
    }
])
// const jumpFrequency = ref(0)
// const isStop = ref(0)
// const newListItem = ref([])
// const triggerUpdate = ref(null)
const currentDeviceInfo = ref({
    name: '',
    id: '未知ID',
    deviceState: BleConnection.Scan,
    hardwareVersion: 'V---',
    bootVersion: '未知',
    appVersion: 'V---',
    serverVersion: '---'
});
const currentPanelProps = computed(() => {
  // 只有 activeIndex === 1（Programmable DC Power）才传这一组
  if (activeIndex.value === 1) {
    return {
      isMobile: isMobile.value,
      programBool: programBool.value,
      currentIndex: workState.workingIndex,
      jumpFrequency: workState.frequency,
      isStop: workState.isStop,
      newListItem: programCurrentList,
      triggerUpdate: eventTag,
    }
  }
  return {
    isMobile: isMobile.value,
  }   // 其他面板
})



const equipment_infos = ref([
    { name: 'Equipment Model',      value: 'model' },
    { name: 'Battery Temperature',  value: '26°C/78°F' },
    { name: 'Firmware Version',     value: 'V1.1.1' },
    { name: 'System Version',       value: 'V1.1.1' },
]);

const basic_infos = ref([
    { name: 'Time',      value: '05:27:37' },
    { name: 'Energy',  value: '0Wh' },
    { name: 'Power',     value: '0w' },
]);

const buttons = ref([
  { key: 'a', label: '功能 A', icon: '📋' },
  { key: 'b', label: '功能 B', icon: '📋' },
  { key: 'c', label: '功能 C', icon: '📋' },
  { key: 'c', label: '功能 C', icon: '📋' },
])

const navItems = [
    { id: 0, name: 'Regulated DC Power', icon: 'fas fa-cog', component: RegulatedDcPanel },
    { id: 1, name: 'Programmable DC Power', icon: 'fas fa-cog', component: ProgrammableDcPanel  },
    { id: 2, name: 'USB-C PD-SRC', icon: 'fas fa-cog', component: UsbPdPanel },
    { id: 3, name: 'Charger', icon: 'fas fa-star', component: ChargerPanel },
]

/* ---------- function ---------- */
function getFlex(i) {
  return activeIndex.value === i ? 0.6 : otherFlex.value
}


const goBackWebLink = async () => {
    if (isMobile.value) {
        console.log('移动端返回事件, 当前 currentTab', currentTab.value);
        // if (window.nativeBridge != null) {
        //     if (currentTab.value == 'infoComponent') {
        //         window.nativeBridge.backToHome();
        //     }else if (currentTab.value == 'setComponent') {
        //         if (!selectListBool) {
        //             selectListBool.value = true;
        //             // console.log('设置页面 次列表 -> 主列表');
        //         }else {
        //             currentTab.value = 'infoComponent';
        //             // console.log('设置页面 主列表 -> 工作页面: ', workState.value.model);
        //         }
              
        //     }else if (currentTab.value == 'editComponent') {
        //         currentTab.value = 'infoComponent';
        //         console.log('预设值页面 主列表 -> 工作页面, workState.value, indexNav.value', workState.value.model, indexNav.value);
        //         // console.log('可编程列表 ', controlNumber.value);
        //     }
        // }

    }else{
        console.log('返回主页')
        // if (!isMobile.value && !connectBool.value || (manager == null)) {
        //     router.push('/');
        // } else {
        //     manager.autoConnect = true;
        //     await manager.disconnect(false);
        //     resetAll();
        //     router.replace('/');
        // }
    }
};

const handleLanguage = async (lang) => {
    console.log('handleLanguage')
    // if (isConnected.value) {
    //     try {
    //         isProcessingC8 = true;
    //         let isConnectSuccess = false;
    //         if (abortController) {
    //             abortController.abort();
    //             abortController = null;
    //             reqSendBool = false;
    //         }
    //         packUser = dpReq.setLanguage(lang == 'zh' ? 1 : 0);
    //         let sendPackUser = packUser;
    //         reqSendBool = true;
    //         await new Promise(resolve => setTimeout(resolve, 200));
    //         await manager.sendData(sendPackUser);
    //         isConnectSuccess = await waitForSpecificResponse(0xA3, 2000);
    //     } catch (e) {
    //         console.log("setlang error", e);
    //     } finally {
    //         isProcessingC8 = false;
    //         reqSendBool = false;
    //         packUser = null;
    //         abortController = null;
    //         sendPacketData();
    //     }
    // }
};


/********************************************* 
* watch
********************************************/

watch(activeIndex, (val) => {
  const item = navItems.find(i => i.id === val)
  if (!item) return
  currentPanel.value = item.component
}, { immediate: true })

/********************************************* 
* mounted
********************************************/

const getDeviceLogo = computed(() => {
    console.log("getDeviceLogo: ", currentDeviceInfo.value.name)
    return isConnected.value && currentDeviceInfo.value.name != '' ? `${currentDeviceInfo.value.name}.svg` : 'MP305.svg';
});

// 按钮被选中宽度 0.6，其余平分剩下的 0.4
const otherFlex = computed(() => {
  const n = buttons.value.length
  return n > 1 ? 0.4 / (n - 1) : 1
})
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
.header{
  --header-bg: #f2f2f2;
  --tab-idle-bg: #e6e6e6;
  --tab-idle-fg: #666;
  --tab-active-bg: #bfbfbf;
  --tab-active-fg: #000;
  --gap: 8px;

  background-color: var(--header-bg);
  flex: 0.93;
  display: flex;
  flex-direction: row;
  align-items: center;
  column-gap: var(--gap);
  padding: 0 16px;
}
/* ---------- 占位 / 图片 ---------- */
.spacer {
  flex: 1;
  height: 100%;
}

.header-logo {
  height: 23px;
  width: auto;                     /* 图片用 width/height，不要用 flex */
  object-fit: contain;
  flex-shrink: 0;                  /* 图片不被压缩 */
}
.header-badge {
  height: 22px;
  width: auto;
  object-fit: contain;
  flex-shrink: 0;
}
/* ---------- 按钮组 ---------- */
.btn-group {
  flex: 2.8 1 0;                  
  height: 100%;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  min-width: 0;                    /* 允许收缩，防止子项撑破 */
}

/* ---------- 按钮 ---------- */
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
}

/* ---- 颜色集中管理，改主题只改这里 ---- */
.body-content-bg{
    background-color: #ffffff;
    height: 100%;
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
.equipment-form {
  width: 100%;
  flex: 5.7 1 0%;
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



.footer{
    background-color: #d9d9d9;
    flex: 0.29;
}
</style>