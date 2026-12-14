import { memo } from 'react'

import Section from '../../components/Section'
import SettingGroup from '../../components/SettingGroup'
import IsSavePlayTime from './IsSavePlayTime'
import IsSwipeToShowPlaylist from './IsSwipeToShowPlaylist'
import PlayHighQuality from './PlayHighQuality'
import IsHandleAudioFocus from './IsHandleAudioFocus'
import IsEnableAudioPreload from './IsEnableAudioPreload'
import IsAutoCleanPlayedList from './IsAutoCleanPlayedList'
import IsShowBluetoothLyric from './IsShowBluetoothLyric'
import IsShowNotificationImage from './IsShowNotificationImage'
import IsShowLyricTranslation from './IsShowLyricTranslation'
import IsShowLyricRoma from './IsShowLyricRoma'
import IsS2T from './IsS2T'
import ClearCache from './ClearCache'
import IsEnableAutoToggleSource from './IsEnableAutoToggleSource'
import ToggleSourceMaxRetry from './ToggleSourceMaxRetry'
import IsEnableFailureStrategy from './IsEnableFailureStrategy'
import FailureStrategy from './FailureStrategy'
import IsAutoPlayOnReturn from './IsAutoPlayOnReturn'
import { useI18n } from '@/lang'
import PlatformScreen from '../PlatformScreen'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_player')} sectionId="setting_player">
      <SettingGroup title="播放行为" description="进度记忆、播放列表与音频控制">
        <IsSavePlayTime />
        <IsAutoPlayOnReturn />
        <IsSwipeToShowPlaylist />
        <IsAutoCleanPlayedList />
        <IsHandleAudioFocus />
        <IsEnableAudioPreload />
      </SettingGroup>
      <SettingGroup title="歌词显示" description="蓝牙歌词、翻译、罗马音与繁体转换">
        <IsShowBluetoothLyric />
        <IsShowLyricTranslation />
        <IsShowLyricRoma />
        <IsS2T />
      </SettingGroup>
      <ClearCache />
      <SettingGroup title="自动换源与失败重试" description="换源开关、尝试次数与失败策略">
        <IsEnableAutoToggleSource />
        <ToggleSourceMaxRetry />
        <IsEnableFailureStrategy />
        <FailureStrategy />
      </SettingGroup>
      <PlayHighQuality />
      <PlatformScreen />
    </Section>
  )
})
