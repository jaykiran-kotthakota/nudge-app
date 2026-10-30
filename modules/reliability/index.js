import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

// null on iOS/web, and on Android builds that predate the module.
export default Platform.OS === 'android' ? requireOptionalNativeModule('Reliability') : null;
