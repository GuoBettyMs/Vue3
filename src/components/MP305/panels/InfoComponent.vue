<template> 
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
                        <div style="min-height:0;width:100%;flex:5.7 1 0%;display:flex;flex-direction:column;" data-v-7b61818e="">
                            <keep-alive :max="3">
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
                    <div style="width:100%;height:100%;background-color:#f1f1f1;border:2px solid #000000;display: flex;flex-direction: column;align-items: center;justify-content: center;" data-v-7b61818e=""><img src="@/assets/image/default-bg.jpg" style="width:40px;height:34px;" ><span > Remote Control </span></div>
                </fieldset>
            </form>
        </div>
    </div>
</template> 

<script setup>
import { ref, computed, watch, shallowRef, onDeactivated, onUnmounted, onMounted, getCurrentInstance } from 'vue'

/***************** 导入: 协议请求/解析 *****************/

import { DP3005Resp } from '@/ble/packet/resp/DP3005Resp.js'

/***************** 导入: UI 渲染 *****************/
import ChargerPanel from '@/components/MP305/panels/ChargerPanel.vue' 
import RegulatedDcPanel from '@/components/MP305/panels/RegulatedDcPanel.vue'
import ProgrammableDcPanel from '@/components/MP305/panels/ProgrammableDcPanel.vue'
import UsbPdPanel from '@/components/MP305/panels/UsbPdPanel.vue'



const currentPanel = shallowRef(RegulatedDcPanel)
const activeIndex = ref(0)   // 默认选中 infoComponent 的第一个模式: RegulatedDcPanel
const equipment_infos = ref([
    { name: 'Equipment Model',      value: 'model' },
    { name: 'Battery Temperature',  value: '26°C/78°F' },
    { name: 'Firmware Version',     value: 'V1.1.1' },
    { name: 'System Version',       value: 'V1.1.1' },
]);
const navItems = [
    { id: 0, name: 'Regulated DC Power', icon: 'fas fa-cog', component: RegulatedDcPanel },
    { id: 1, name: 'Programmable DC Power', icon: 'fas fa-cog', component: ProgrammableDcPanel  },
    { id: 2, name: 'USB-C PD-SRC', icon: 'fas fa-cog', component: UsbPdPanel },
    { id: 3, name: 'Charger', icon: 'fas fa-star', component: ChargerPanel },
]
const basic_infos = ref([
    { name: 'Time',      value: '05:27:37' },
    { name: 'Energy',  value: '0Wh' },
    { name: 'Power',     value: '0w' },
]);

const currentPanelProps = computed(() => {
  switch (props.workState.model) {
    case 0: // RegulatedDcPanel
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
const props = defineProps({
  isMobile:       { type: Boolean, default: false },
  workState:      { type: Object, default: new DP3005Resp() },
//   connectSets:    { type: Object,  default: new DPConnectModel() },
//   newListItem:    { type: Array,   default: () => [] },   
})


watch(activeIndex, (val) => {
    // if (isConnected.value && !isMobile.value)
    // {
        console.log('activeIndex: ', val)
        const item = navItems.find(i => i.id === val)
        if (!item) return
        currentPanel.value = item.component
        // currentComponent.value = item.component
    // }

}, { immediate: true })

</script>

<style scoped>
*, *::before, *::after {
    box-sizing: border-box;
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

</style>