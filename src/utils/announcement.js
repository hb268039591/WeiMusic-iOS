import { httpGet } from '@/utils/request'

// ===== 调试开关 =====
// DEBUG_MODE = true: 调试模式，每次启动直接弹出公告（忽略ID检查）
// DEBUG_MODE = false: 正常模式，只有ID变化时才弹出公告
export const DEBUG_MODE = false

// ===== 本地测试模式 =====
// 将 TEST_MODE 设为 true 使用本地测试数据
// 将 TEST_MODE 设为 false 使用远程 GitHub 数据
const TEST_MODE = true

const testAnnouncementData = {
  announcementId: 'weimusic-welcome-wechat-v1',
  title: '欢迎使用 薇Music',
  content: '## 添加微信号\n\n感谢使用 薇Music，如有问题可以添加开发者微信进行交流。软件自用或者朋友使用。\n\n### 微信号\n\n**hbbmyw**\n\n### 提示\n\n点击 **复制** 按钮可快速复制微信号',
  image: '',
  buttons: [
    {
      text: '复制',
      enabled: true,
      url: 'wechat-id:hbbmyw'
    },
    {
      text: '关闭',
      enabled: true,
      url: ''
    }
  ]
}
// ===== 测试模式结束 =====

const address = [
  ['https://gh.llkk.cc/https://raw.githubusercontent.com/WalnutBai/lx-lxwalnut-music-mobile/master/publish/announcement.json', 'direct'],
  ['https://raw.githubusercontent.com/WalnutBai/lx-lxwalnut-music-mobile/master/publish/announcement.json', 'direct'],
  ['https://cdn.jsdelivr.net/gh/WalnutBai/lx-lxwalnut-music-mobile/publish/announcement.json', 'direct'],
  ['https://fastly.jsdelivr.net/gh/WalnutBai/lx-lxwalnut-music-mobile/publish/announcement.json', 'direct'],
  ['https://gcore.jsdelivr.net/gh/WalnutBai/lx-lxwalnut-music-mobile/publish/announcement.json', 'direct'],
]

const request = async (url, retryNum = 0) => {
  return new Promise((resolve, reject) => {
    httpGet(
      url,
      {
        timeout: 10000,
      },
      (err, resp, body) => {
        if (err || resp.statusCode != 200) {
          ++retryNum >= 3
            ? reject(err || new Error(resp.statusMessage || resp.statusCode))
            : request(url, retryNum).then(resolve).catch(reject)
        } else resolve(body)
      }
    )
  })
}

const getDirectInfo = async (url) => {
  return request(url).then((info) => {
    if (!info || !info.announcementId) throw new Error('Invalid announcement data')
    return info
  })
}

export const getAnnouncementInfo = async (index = 0) => {
  // 本地测试模式：直接返回测试数据
  // 每次调用都返回新对象，确保 ID 变化能被检测到
  if (TEST_MODE) {
    console.log('[Announcement] Running in TEST MODE, ID:', testAnnouncementData.announcementId)
    return { ...testAnnouncementData }
  }

  const [url, source] = address[index]
  let promise

  switch (source) {
    case 'direct':
      promise = getDirectInfo(url)
      break
    default:
      promise = getDirectInfo(url)
  }

  return promise.catch(async (err) => {
    index++
    if (index >= address.length) throw err
    return getAnnouncementInfo(index)
  })
}
