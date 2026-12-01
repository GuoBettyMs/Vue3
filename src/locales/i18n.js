//src/utils/i18n.js
import { createI18n } from 'vue-i18n'
import zhCN from '@/locales/resource/zh-CN.js'
import enUS from '@/locales/resource/en-US.js'

// 获取浏览器语言或本地存储的语言
const savedLocale = localStorage.getItem('locale') || 'zh-CN'
const messages = {
    'zh-CN': zhCN,
    'en-US': enUS,
};

const i18n = createI18n({
    legacy: false,          // 使用 Composition API 风格
    locale: savedLocale,    // 当前语言
    fallbackLocale: 'en-US', // 回退语言
    messages
})

export default i18n
