import './src/polyfills/crypto';
import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import App from './App';

if (Platform.OS !== 'web') {
  try {
    require('./src/notify/background');
  } catch (e) {
    console.warn('background task setup skipped', e);
  }
}

registerRootComponent(App);

// Home-screen widgets (Android only): headless task for draws and checkbox taps.
if (Platform.OS === 'android') {
  try {
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    const { widgetTaskHandler } = require('./src/widgets/taskHandler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch (e) {
    console.warn('widget task setup skipped', e);
  }
}
