import { forwardRef, useImperativeHandle, useRef, useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Modal, { type ModalType } from '@/components/common/Modal';
import WebView from 'react-native-webview';
import { useTheme } from '@/store/theme/hook';
import { useStatusbarHeight } from '@/store/common/hook';
import { Icon } from '@/components/common/Icon';
import Text from '@/components/common/Text';
import { toast } from '@/utils/tools';
import wyApi from '@/utils/musicSdk/wy/user';
import CookieManager from '@react-native-cookies/cookies';
import { saveWyCookie } from '@/core/wyCookie';


const LOGIN_URL = 'https://music.163.com/m/login';

export interface WebLoginModalType {
  show: () => void;
}

const Header = ({ onClose }: { onClose: () => void }) => {
  const theme = useTheme();
  const statusBarHeight = useStatusbarHeight();

  return (
    <View style={[styles.header, { height: 50 + statusBarHeight, paddingTop: statusBarHeight, backgroundColor: theme['c-content-background'] }]}>
      <TouchableOpacity onPress={onClose} style={styles.backButton}>
        <Icon name="chevron-left" size={24} color={theme['c-font']} />
      </TouchableOpacity>
      <Text size={18}>网易云音乐登录</Text>
      <View style={styles.backButton} />
    </View>
  );
};
export default forwardRef<WebLoginModalType, {}>((props, ref) => {
  const modalRef = useRef<ModalType>(null);
  const webViewRef = useRef<any>(null);
  const loggedInRef = useRef(false);
  const sessionRef = useRef(0);
  const activeRef = useRef(false);
  const checkingSessionRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [message, setMessage] = useState('请完成网易云登录，成功后会自动保存 Cookie');
  const theme = useTheme();

  useImperativeHandle(ref, () => ({
    show() {
      loggedInRef.current = false;
      activeRef.current = true;
      sessionRef.current += 1;
      checkingSessionRef.current = null;
      setSessionKey(sessionRef.current);
      setMessage('请完成网易云登录，成功后会自动保存 Cookie');
      setVisible(true);
      modalRef.current?.setVisible(true);
    },
  }));

  const stopPolling = useCallback(() => {
    activeRef.current = false;
    sessionRef.current += 1;
    setVisible(false);
  }, []);

  const handleClose = useCallback(() => {
    stopPolling();
    modalRef.current?.setVisible(false);
  }, [stopPolling]);

  const captureCookie = useCallback(async (manual = false) => {
    const session = sessionRef.current;
    const isCurrent = () => activeRef.current && sessionRef.current === session;
    if (!isCurrent() || loggedInRef.current) return;
    if (checkingSessionRef.current === session) {
      if (manual) setMessage('正在读取并验证 Cookie，请稍候…');
      return;
    }
    checkingSessionRef.current = session;
    try {
      // Read the WKWebView store, including HttpOnly cookies, even on SPA login pages.
      const cookies = await CookieManager.get('https://music.163.com', true);
      if (!isCurrent()) return;
      if (!cookies.MUSIC_U?.value) {
        if (manual) {
          setMessage('未读取到网易云登录 Cookie，请确认登录成功后重试');
          toast('未获取到网易云 Cookie，请确认登录后重试');
        }
        return;
      }
      const cookie = Object.values(cookies).map(c => `${c.name}=${c.value}`).join('; ');
      setMessage('正在验证并保存登录状态…');
      await wyApi.getUid(cookie, 0, { silent: true, forceRefresh: true });
      if (!isCurrent()) return;
      await saveWyCookie(cookie, isCurrent);
      if (!isCurrent()) return;
      loggedInRef.current = true;
      toast('登录成功，已自动获取Cookie！');
      handleClose();
    } catch {
      if (isCurrent()) {
        setMessage('Cookie 验证失败，请确认登录状态后重试；原 Cookie 已保留');
        if (manual) toast('Cookie 获取或验证失败，请稍后重试');
      }
    } finally {
      if (checkingSessionRef.current === session) checkingSessionRef.current = null;
    }
  }, [handleClose]);

  useEffect(() => {
    if (!visible) return;
    const timer = setInterval(() => { void captureCookie(); }, 1500);
    return () => { clearInterval(timer); };
  }, [visible, captureCookie]);
  useEffect(() => () => { activeRef.current = false; sessionRef.current += 1; }, []);

  const injectedJavaScriptBeforeContentLoaded = `
    (function() {
      if (window.__lxNeteaseLoginTouchPatch) return true;
      window.__lxNeteaseLoginTouchPatch = true;

      var originalAddEventListener = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function(type, listener, options) {
        var isCapture = options === true || !!(options && options.capture);
        var isBodyTouchMove = type === 'touchmove' && isCapture && (this === document || this === document.body);
        if (isBodyTouchMove && typeof listener === 'function') {
          var wrappedListener = function(event) {
            var yidun = document.querySelector('.yidun');
            if (yidun && !yidun.contains(event.target)) return;
            return listener.call(this, event);
          };
          return originalAddEventListener.call(this, type, wrappedListener, options);
        }
        return originalAddEventListener.call(this, type, listener, options);
      };

      var touchStartX = 0;
      var touchStartY = 0;

      document.addEventListener('touchstart', function(event) {
        if (!event.touches || event.touches.length !== 1) return;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
      }, true);

      document.addEventListener('touchend', function(event) {
        if (!event.changedTouches || event.changedTouches.length !== 1) return;
        var touch = event.changedTouches[0];
        if (Math.abs(touch.clientX - touchStartX) > 8 || Math.abs(touch.clientY - touchStartY) > 8) return;

        var target = event.target;
        if (!target || !target.closest) return;
        if (target.closest('a[href*="official-terms"]')) return;

        var clickable = target.closest('span,label');
        if (!clickable) return;

        var terms = clickable.parentElement;
        if (
          !terms ||
          !terms.textContent ||
          terms.textContent.indexOf('同意') === -1 ||
          !terms.querySelector('a[href*="official-terms"]')
        ) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        clickable.dispatchEvent(new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window,
        }));
      }, true);

      return true;
    })();
  `;
  const injectedJavaScript = `true;`;

  return (
    <Modal ref={modalRef} onHide={stopPolling} statusBarPadding={false} bgHide={false}>
      <View style={[styles.container, { backgroundColor: theme['c-content-background'] }]}>
        <Header onClose={handleClose} />
        <Text style={styles.loginHint} size={12} color={theme['c-font-label']}>{message}</Text>
        {visible && <WebView
          key={sessionKey}
          ref={webViewRef}
          source={{ uri: LOGIN_URL }}
          style={styles.webView}
          onMessage={() => { void captureCookie(); }}
          injectedJavaScriptBeforeContentLoaded={injectedJavaScriptBeforeContentLoaded}
          injectedJavaScript={injectedJavaScript}
          onNavigationStateChange={() => { void captureCookie(); }}
          onLoadEnd={() => { void captureCookie(); }}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          userAgent="Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
        />}
        <View style={[styles.footer, { backgroundColor: theme['c-content-background'] }]}>
          <Text style={styles.footerHint} size={12} color={theme['c-font-label']}>
            登录完成后如果未自动获取 Cookie，可点击下方按钮手动获取
          </Text>
          <TouchableOpacity
            onPress={() => captureCookie(true)}
            style={styles.getCookieBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="手动获取网易云 Cookie"
          >
            <Text size={16} color="#ffffff">获取 Cookie</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  loginHint: { paddingHorizontal: 16, paddingVertical: 10 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#eee',
  },
  footerHint: { marginBottom: 10, lineHeight: 18 },
  webView: { flex: 1 },
  getCookieBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1677ff',
  },
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backButton: {
    padding: 5,
    width: 40,
  },
});
