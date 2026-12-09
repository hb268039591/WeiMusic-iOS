import { memo } from 'react';
import InputItem, { type InputItemProps } from '../../components/InputItem';
import { useI18n } from '@/lang';
import { useSettingValue } from '@/store/setting/hook';
import { saveWyCookie } from '@/core/wyCookie';
import { toast } from '@/utils/tools';



export default memo(({ compact = false }: { compact?: boolean }) => {
  const t = useI18n();
  const cookie = useSettingValue('common.wy_cookie');

  const handleChanged: InputItemProps['onChanged'] = (text, callback) => {
    if (text.trim() === cookie) return;
    void saveWyCookie(text).then(() => callback(text.trim())).catch(() => {
      toast('Cookie 保存失败，请重试', 'long');
    });
  };

  return (
      <InputItem
        compact={compact}
        value={cookie}
        label={t('setting_basic_wy_cookie')}
        onChanged={handleChanged}
        placeholder={t('setting_basic_wy_cookie_placeholder')}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
  );
});
