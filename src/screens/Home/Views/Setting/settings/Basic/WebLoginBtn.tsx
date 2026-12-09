import { memo } from 'react';
import { View } from 'react-native';
import { createStyle } from '@/utils/tools';
import Button from '../../components/Button';

export default memo(({ platform }: { platform?: 'wy' | 'tx' | 'kg' }) => {
  const handleShowWyLoginModal = () => {
    global.app_event.showWebLogin();
  };

  const handleShowTxLoginModal = () => {
    global.app_event.showTxWebLogin();
  };

  const handleShowKgLoginModal = () => {
    global.app_event.showKgWebLogin();
  };

  return (
    <View style={[styles.content, platform && { paddingLeft: 0, marginBottom: 0 }]}>
      {(!platform || platform === 'wy') && <Button onPress={handleShowWyLoginModal}>登录网易云音乐</Button>}
      {(!platform || platform === 'tx') && <Button onPress={handleShowTxLoginModal}>登录QQ音乐</Button>}
      {(!platform || platform === 'kg') && <Button onPress={handleShowKgLoginModal}>登录酷狗音乐</Button>}
    </View>
  );
});

const styles = createStyle({
  content: {
    marginBottom: 5,
    paddingLeft: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
