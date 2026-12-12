import { memo } from 'react'
import SubTitle from '../components/SubTitle'
import { useI18n } from '@/lang/i18n'
import WyCookie from './Basic/WyCookie'
import TxCookie from './Basic/TxCookie'
import KgCookie from './Basic/KgCookie'
import SerpApiKey from './Basic/SerpApiKey'
import WebLoginBtn from './Basic/WebLoginBtn'
import Source from './Basic/Source'
import SourceTest from './Basic/SourceTest'
import SourceName from './Basic/SourceName'
import SettingGroup from '../components/SettingGroup'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()

  return (
    <SubTitle title={t('setting_platform')} collapsible>
      <Text size={12} color={theme['c-font-label']} style={{ marginBottom: 14, lineHeight: 18 }}>按需展开设置。登录完成后会自动保存，Cookie 默认隐藏。</Text>
      <Source />
      <SourceTest />
      <SettingGroup title="网易云音乐" description="网页登录与 Cookie 管理">
        <WyCookie compact />
        <WebLoginBtn platform="wy" />
      </SettingGroup>
      <SettingGroup title="QQ音乐" description="网页登录与 Cookie 管理">
        <TxCookie compact />
        <WebLoginBtn platform="tx" />
      </SettingGroup>
      <SettingGroup title="酷狗音乐" description="网页登录与 Cookie 管理">
        <KgCookie compact />
        <WebLoginBtn platform="kg" />
      </SettingGroup>
      <SettingGroup title="高级选项" description="平台名称显示与搜索补充服务">
        <SourceName compact />
        <SerpApiKey compact />
      </SettingGroup>
    </SubTitle>
  )
})
