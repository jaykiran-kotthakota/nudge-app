import React, { useEffect, useState } from 'react';
import { View, Platform, StyleSheet, useWindowDimensions, Pressable, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { onAuthStateChanged } from 'firebase/auth';

import TodayScreen from './src/screens/TodayScreen';
import UpcomingScreen from './src/screens/UpcomingScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AddScreen from './src/screens/AddScreen';
import { linking } from './src/navigation/linking';
import ReliabilityScreen from './src/screens/ReliabilityScreen';
import HabitDetailScreen from './src/screens/HabitDetailScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import { getServices } from './src/sync/firebase';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { fontAssets, fonts } from './src/theme/fonts';
import PillTabBar from './src/components/PillTabBar';
import { UpdateProvider } from './src/components/UpdateProvider';
import { DialogProvider } from './src/components/Dialog';
import { RemindersProvider, useReminders } from './src/data/RemindersContext';
import { initNotifications, handleResponse } from './src/notify';
import { registerBackgroundTasks } from './src/notify/background';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const navRef = createNavigationContainerRef();
const FIRST_RUN_KEY = 'nudge.reliability_seen';

// Installable PWA: the manifest and iOS home-screen tags (iOS web push requires an installed app).
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  [
    ['link', { rel: 'manifest', href: '/manifest.json' }],
    ['link', { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }],
    ['meta', { name: 'theme-color', content: '#3D4A8F' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: 'Nudge' }],
  ].forEach(([tag, attrs]) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  });
}

// Notification taps/actions → reminder updates; "Plan tomorrow" opens quick add.
function useNotificationRouting(refresh) {
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const openAdd = () => navRef.isReady() && navRef.navigate('Add');
    const route = async (response) => {
      await handleResponse(response, { onOpenAdd: openAdd });
      refresh();
    };
    initNotifications().then(registerBackgroundTasks);
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (r) route(r).then(() => Notifications.clearLastNotificationResponseAsync());
    });
    const sub = Notifications.addNotificationResponseReceivedListener(route);
    return () => sub.remove();
  }, [refresh]);
}

const TABS = {
  Today: { label: 'Today', active: 'sunny', inactive: 'sunny-outline' },
  Upcoming: { label: 'Upcoming', active: 'calendar', inactive: 'calendar-outline' },
  Habits: { label: 'Habits', active: 'repeat', inactive: 'repeat-outline' },
  Settings: { label: 'Settings', active: 'settings', inactive: 'settings-outline' },
};

function useTabPress(state, navigation) {
  return (route, index) => {
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (state.index !== index && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };
}

// "+" from the Habits tab pre-fills a daily recurrence.
function openAdd(state, navigation) {
  const from = state.routes[state.index].name;
  navigation.navigate('Add', from === 'Habits' ? { prefill: 'every day ' } : undefined);
}


const MobileBottomTabs = ({ state, navigation }) => (
  <PillTabBar state={state} navigation={navigation} tabs={TABS} onAdd={() => openAdd(state, navigation)} addLabel="Add reminder" />
);

const WebSidebar = ({ state, navigation }) => {
  const { colors } = useTheme();
  const onPress = useTabPress(state, navigation);

  return (
    <View style={[styles.sidebar, { backgroundColor: colors.bg, borderRightColor: colors.border }]}>
      <Text style={[styles.sidebarTitle, { color: colors.text }]}>Nudge</Text>
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const tab = TABS[route.name];
        return (
          <Pressable
            key={route.key}
            onPress={() => onPress(route, index)}
            style={[styles.sidebarLink, isFocused && { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name={isFocused ? tab.active : tab.inactive} size={20} color={isFocused ? colors.text : colors.textMuted} />
            <Text style={[styles.sidebarLinkText, { color: isFocused ? colors.text : colors.textMuted, fontFamily: isFocused ? fonts.sansSemi : fonts.sans }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
      <Pressable onPress={() => openAdd(state, navigation)} style={[styles.sidebarAdd, { backgroundColor: colors.primary }]}>
        <Ionicons name="add" size={20} color={colors.onPrimary} />
        <Text style={[styles.sidebarAddText, { color: colors.onPrimary }]}>New reminder</Text>
      </Pressable>
    </View>
  );
};

function MainTabs() {
  const { width } = useWindowDimensions();
  const isWebWide = Platform.OS === 'web' && width > 768;
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      tabBar={(props) => (isWebWide ? <WebSidebar {...props} /> : <MobileBottomTabs {...props} />)}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg, marginLeft: isWebWide ? 250 : 0 } }}
    >
      <Tab.Screen name="Today" component={TodayScreen} />
      <Tab.Screen name="Upcoming" component={UpcomingScreen} />
      <Tab.Screen name="Habits" component={HabitsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function RootApp() {
  const [fontsLoaded] = useFonts(fontAssets);
  const { colors, isDarkMode } = useTheme();
  const { refresh } = useReminders();
  useNotificationRouting(refresh);
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    const s = getServices();
    if (!s) {
      setUser(null);
      return;
    }
    const off = onAuthStateChanged(s.auth, (u) => setUser(u));
    return off;
  }, []);

  // First launch: walk through permissions + battery settings before the first reminder is due.
  const onReady = async () => {
    if (!user || await AsyncStorage.getItem(FIRST_RUN_KEY)) return;
    await AsyncStorage.setItem(FIRST_RUN_KEY, '1');
    navRef.navigate('Reliability');
  };

  const navTheme = {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.surface, primary: colors.primary, text: colors.text, border: colors.border },
  };

  if (!fontsLoaded || user === undefined) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <View style={[styles.webContainer, { backgroundColor: colors.bg }]}>
      {/* Widget deep links (nudge://…) are native-only; web keeps its plain URLs. */}
      <NavigationContainer ref={navRef} theme={navTheme} onReady={onReady} linking={Platform.OS === 'web' ? undefined : linking}>
        <StatusBar style={isDarkMode ? 'light' : 'dark'} />
        <Stack.Navigator key={user?.uid || 'signed-out'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          {!user ? (
            <>
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Main" component={MainTabs} />
              <Stack.Screen name="Add" component={AddScreen} options={{ presentation: 'modal' }} />
              <Stack.Screen name="Reliability" component={ReliabilityScreen} options={{ presentation: 'modal' }} />
              <Stack.Screen name="Habit" component={HabitDetailScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RemindersProvider>
          <DialogProvider>
            <UpdateProvider appKey="nudge">
              <RootApp />
            </UpdateProvider>
          </DialogProvider>
        </RemindersProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webContainer: { flex: 1, width: '100%' },
  sidebar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 250, borderRightWidth: 1, paddingVertical: 32, paddingHorizontal: 20, gap: 6 },
  sidebarTitle: { fontFamily: fonts.serif, fontSize: 28, marginBottom: 32, paddingHorizontal: 12 },
  sidebarLink: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  sidebarLinkText: { fontSize: 15, marginLeft: 12 },
  sidebarAdd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 24, paddingVertical: 12, borderRadius: 14 },
  sidebarAddText: { fontFamily: fonts.sansSemi, fontSize: 15, marginLeft: 8 },
});
