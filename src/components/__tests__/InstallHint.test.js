import { shouldShowInstallHint } from '../InstallHint';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1';

test('iPhone Safari, not installed → show', () => expect(shouldShowInstallHint(IPHONE_SAFARI, false)).toBe(true));
test('iPad (desktop-class UA with touch) → show', () => expect(shouldShowInstallHint(IPAD_SAFARI, false, 5)).toBe(true));
test('already installed → hide', () => expect(shouldShowInstallHint(IPHONE_SAFARI, true)).toBe(false));
test('Android Chrome → hide', () => expect(shouldShowInstallHint(ANDROID_CHROME, false)).toBe(false));
test('Chrome on iPhone → show (install still needed; done via Share menu)', () => expect(shouldShowInstallHint(IPHONE_CHROME, false)).toBe(true));
test('Mac desktop Safari without touch → hide', () => expect(shouldShowInstallHint(IPAD_SAFARI, false, 0)).toBe(false));
