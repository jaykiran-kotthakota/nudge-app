import './src/polyfills/crypto';
import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import './src/notify/background';
import App from './App';

registerRootComponent(App);

// Home-screen widgets (Android only): headless task for draws and checkbox taps.
if (Platform.OS === 'android') {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/widgets/taskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
}
