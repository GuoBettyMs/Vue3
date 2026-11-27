// 使用 vite.config.js 中定义的全局变量

// 基础路径
export const BASE_PATH = __BASE_PATH__

// API 基础 URL
export const API_BASE_URL = __API_BASE_URL__

// 应用版本号
export const APP_VERSION = __APP_VERSION__

// 是否开发环境
export const IS_DEV = __IS_DEV__

// 示例：动态构建图片路径
export function getAssetUrl(path) {
  return `${BASE_PATH}${path}`
}

// 示例：构建 API 请求地址
export function getApiUrl(endpoint) {
  return `${API_BASE_URL}${endpoint}`
}
