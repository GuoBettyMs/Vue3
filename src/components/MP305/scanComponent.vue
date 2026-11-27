<script setup>
import { defineProps, defineEmits } from 'vue'

const props = defineProps({
  supportObj: {
    type: Object,
    default: () => ({
      hidBool: false,
      bleBool: false
    })
  }
})

const emit = defineEmits(['onRequest'])

const deviceRequest = (bleBool) => {
  emit('onRequest', bleBool)
}
</script>

<template>
  <div class="scan-content">
    <img style="width: 100%;margin-bottom: 16px;" src="@/assets/image/default-bg.jpg"/>
    <div style="width:75%">
      <div class="scan-connectbox" @click="deviceRequest(false)" v-show="supportObj.hidBool || (!supportObj.hidBool && !supportObj.bleBool)">
        <div class="scan-leftbox">
          <div class="scan-type"></div>
          <span>{{ $t('wiredCon') }}</span>
        </div>
        <div class="scan-connectbox-add">
        </div>
      </div>
      <div class="scan-connectbox" @click="deviceRequest(true)" style="margin-top:20px" v-show="supportObj.bleBool || (!supportObj.hidBool && !supportObj.bleBool)">
        <div class="scan-leftbox">
          <div class="scan-type"></div>
          <span>{{ $t('wirelessCon') }}</span>
        </div>
        <div class="scan-connectbox-add">
        </div>
      </div>
    </div>
  </div>
</template>
