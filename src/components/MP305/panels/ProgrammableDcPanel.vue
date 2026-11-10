<template>
  <div class="program-con">
    <div class="program-con-nav">
      <span>NO</span><span>V</span><span>A</span><span>S</span>
    </div>
    <div class="program-list">
      <span class="program-list-nodata" v-if="programList.length == 0">{{ $t('noData') }}</span>
      <div 
        v-for="(item, index) in programList" 
        :key="index" 
        class="program-item"
        :class="{
          'program-item-first' : isStop == 1 && index == currentIndex-1,
          'program-item-active': index == currentIndex-1,
          'with-mobile': isMobile  
        }"
      >
        <span>{{ index + 1 }}</span>
        <span v-if="index == programList.length - 1 && item.S == 0">{{ item.V == 0 ? 'Off' : 'Jump' }}</span>
        <span v-else>{{ item.V }}</span>

        <span v-if="index == programList.length - 1 && item.S == 0">{{ item.V == 0 ? '' : getLastA }}</span>
        <span v-else>{{ item.A }}</span>
        <span v-if="index == programList.length - 1 && item.S == 0">{{ item.V == 0 ? '' : jumpFrequency }}</span>
        <span v-else>{{ item.S }}</span>
      </div>
    </div>
  </div>
                  <div class="info-control-program-button" :class="{'info-button-event':connectSets.remoteCon == 0}">
                    <div class="info-program-button" @click="programPatternSelect('prev')">
                        <img src = "@/assets/image/mp305/prev@2x.png" style="width:18px"/>
                    </div>
                    <div class="info-program-button" @click="programPatternSelect(!programBool ? 'start' : 'stop')">

                        <!-- <img :src="BASE_PATH + 'assets/image/mp305/' + (workState.isStop == 1  ? 'start' : 'stop') + '.svg'" /> -->
                        <img :src="getImageUrl(workState.isStop == 1  ? 'start' : 'stop','svg')" />
                    </div>
                    <div class="info-program-button" @click="programPatternSelect('next')">
                        <img src = "@/assets/image/mp305/next@2x.png" style="width:18px"/>
                    </div>
                </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, defineProps, defineEmits } from 'vue'
import { useI18n } from 'vue-i18n'
import { DPConnectModel } from '@/ble/packet/resp/dpstateResp.js'
import { formatNumber, getImageUrl } from '@/utils/constant.js'
import { DP3005Resp } from '@/ble/packet/resp/DP3005Resp.js'

const { t } = useI18n({ useScope: 'global' })
const workState = ref(new DP3005Resp());
const programBool = ref(false)
const props = defineProps({
  isMobile:       { type: Boolean, default: false },
  connectSets:    { type: Object,  default: new DPConnectModel() },
  currentIndex:   { type: Number,  default: 1 },
  jumpFrequency:  { type: Number,  default: 0 },
  isStop:         { type: Number,  default: 0 },
  newListItem:    { type: Array,   default: () => [] },   
  triggerUpdate:  { type: [String, Number, Object, Function], default: null },
})

const emit = defineEmits(['reset-trigger'])

const programList = ref([])
const middleIndex = ref(0)
const operationBool = ref(false)

const getCurrentActive = computed(() => {
  let bool = programBool.value && programList.value.length < 5
  return bool
})

const getLastA = computed(() => {
  const lastV = programList.value[programList.value.length - 1]?.A || 0
  const high8 = (lastV >> 24) & 0xFF
  return high8 & 0x0F
})

const getLastS = computed(() => {
  const lastV = programList.value[programList.value.length - 1]?.A || 0
  return parseInt(lastV & 0xFFFFFF)
})

const scrollToMiddle = () => {
  if (programList.value.length === 0) return
  const listEl = document.getElementsByClassName("program-list")[0]
  
  const middleItem = listEl.children[Math.max(middleIndex.value - 1, 0)]
  
  if (middleItem) {
    let scrollTop = middleItem.offsetTop - listEl.offsetHeight / 2 + (middleItem.offsetHeight - parseFloat(Math.max(700, window.innerHeight) / 100) * 2) / 2
    listEl.scrollTop = window.innerWidth < 600 ? (window.innerHeight <= 667 ? scrollTop + 23 : scrollTop + 10) : scrollTop
  }
}
const programPatternSelect = (model) => {
    let value = 0
    if (model == 'start' || model == 'stop') {
        programBool.value = model == 'start'
        value = 2
    } else {
        eventTag.value = model
        value = model == 'next' ? 3 : 1
    }
    props.onRefreshData({ key: "programControl", value: value })
}

watch(() => props.newListItem, (newVal, oldVal) => {
  programList.value = []
  newVal?.filter((item, i) => {
    let addItem = {
      V: parseFloat(item.V).toFixed(2),
      A: parseFloat(item.A).toFixed(3),
      S: item.S
    }
    programList.value.push(addItem)
  })
  if (programList.value.length > 5) {
    middleIndex.value = Math.max(0, props.currentIndex - 1)
    nextTick(() => scrollToMiddle())
  }
})

watch(() => props.currentIndex, (newVal, oldVal) => {
  let newMiddleIndex = newVal
  newMiddleIndex = Math.max(0, Math.min(programList.value.length - 1, newMiddleIndex == 1 ? newMiddleIndex : newMiddleIndex - 1))
  
  if (newMiddleIndex !== middleIndex.value) {
    middleIndex.value = newMiddleIndex
    emit('reset-trigger')
    if (programList.value.length > 5) {
      nextTick(() => scrollToMiddle())
    }
  }
}, { immediate: true })
</script>

<style scoped>

</style>