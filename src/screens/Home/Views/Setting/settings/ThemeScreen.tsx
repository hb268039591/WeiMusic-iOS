import { memo } from 'react'
import SubTitle from '../components/SubTitle'
import SettingGroup from '../components/SettingGroup'
import { useI18n } from '@/lang/i18n'
import Theme from './Theme/Theme'
import ThemeMode from './Theme/ThemeMode'
import IsDynamicBg from './Theme/IsDynamicBg'
import IsSidebarDynamicBg from './Theme/IsSidebarDynamicBg'
import IsMylistDynamicBg from './Theme/IsMylistDynamicBg'
import IsLandscapeStretch from './Theme/IsLandscapeStretch'
import IsFontShadow from './Theme/IsFontShadow'
import Blur from './Theme/Blur'
import CustomBg from './Theme/CustomBg'
import PicOpacity from './Theme/PicOpacity'
import SectionOpacity from './Theme/SectionOpacity'
import SubContainerOpacity from './Theme/SubContainerOpacity'

export default memo(() => {
  const t = useI18n()

  return (
    <SubTitle title={t('setting_theme')} collapsible>
      <Theme />
      <SettingGroup title="显示与动态背景" description="亮暗模式、背景跟随与文字显示">
        <ThemeMode />
        <IsDynamicBg />
        <IsSidebarDynamicBg />
        <IsMylistDynamicBg />
        <IsLandscapeStretch />
        <IsFontShadow />
      </SettingGroup>
      <CustomBg />
      <PicOpacity />
      <Blur />
      <SectionOpacity />
      <SubContainerOpacity />
    </SubTitle>
  )
})
