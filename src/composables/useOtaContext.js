import { ref, getCurrentInstance } from 'vue'

/**
 * 创建 OTA 更新所需的上下文对象
 * @param {Object} proxy - Vue 组件实例的 proxy 对象
 * @param {Object} refs - 组件中定义的 ref 对象
 * @param {Object} functions - 组件中定义的函数
 * @returns {Object} OTA 上下文对象
 */
export function createOtaContext(proxy, refs, functions) {
  return {
    // 全局属性
    $t: proxy.$t,
    $router: proxy.$router,
    
    // 响应式数据 (refs)
    showModal: refs.showModal,
    alertInfo: refs.alertInfo,
    updateBool: refs.updateBool,
    ota: refs.ota,
    currentDeviceInfo: refs.currentDeviceInfo,
    parsedFirmware: refs.parsedFirmware,
    supportObj: refs.supportObj,
    bleBool: refs.bleBool,
    workState: refs.workState,
    connectSets: refs.connectSets,
    connextBool: ref(false),
    
    // 函数
    updateProgressBar: functions.updateProgressBar,
    resetParams: functions.resetParams,
    sendPacketData: functions.sendPacketData,
    startSendOta: functions.startSendOta
  }
}

/**
 * OTA 相关的 composable
 * 可以在任何需要 OTA 功能的组件中使用
 */
export function useOta() {
  const proxy = getCurrentInstance().proxy
  
  // OTA 实例
  let upOta = null
  let otaManager = null
  
  // 响应式数据
  const updateBool = ref(0)
  const ota = ref(false)
  const currentDeviceInfo = ref({
    name: '',
    id: '未知ID',
    deviceState: 'scan',
    hardwareVersion: 'V---',
    bootVersion: '未知',
    appVersion: 'V---',
    serverVersion: '---'
  })
  const parsedFirmware = ref(null)
  const showModal = ref(false)
  const alertInfo = ref({
    title: "",
    message: ""
  })
  
  // 这些需要从外部组件传入
  const supportObj = ref({ hidBool: false, bleBool: false })
  const bleBool = ref(false)
  const workState = ref({})
  const connectSets = ref({})
  
  // 创建 context 的方法
  function createOtaContextWrapper(refs, functions) {
    return createOtaContext(proxy, {
      showModal,
      alertInfo,
      updateBool,
      ota,
      currentDeviceInfo,
      parsedFirmware,
      supportObj,
      bleBool,
      workState,
      connectSets,
      ...refs
    }, functions)
  }
  
  // 初始化 OTA 的方法
  function initOta(otaRespClass, bleValue, manager) {
    const context = createOtaContextWrapper({}, {})
    otaManager = new otaRespClass(context, bleValue)
    return context
  }
  
  // 初始化 UpdateOta
  function initUpdateOta(updateOtaClass) {
    const context = createOtaContextWrapper({}, {})
    upOta = new updateOtaClass(context)
    return context
  }
  
  return {
    upOta,
    otaManager,
    updateBool,
    ota,
    currentDeviceInfo,
    parsedFirmware,
    showModal,
    alertInfo,
    supportObj,
    bleBool,
    workState,
    connectSets,
    createOtaContextWrapper,
    initOta,
    initUpdateOta
  }
}
