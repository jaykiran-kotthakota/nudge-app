import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors } from './colors';
import { fonts } from './fonts';

const THEME_KEY = 'theme_mode';
const ThemeContext = createContext({ colors: lightColors, fonts, isDarkMode: false, toggleTheme: () => {} });

export const useTheme = () => useContext(ThemeContext);

// Light-first like FinTrack; dark is an opt-in from Settings.
export const ThemeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((t) => { if (t === 'dark') setIsDarkMode(true); }).catch(() => {});
  }, []);

  const toggleTheme = () => {
    setIsDarkMode((prev) => {
      AsyncStorage.setItem(THEME_KEY, prev ? 'light' : 'dark').catch(() => {});
      return !prev;
    });
  };

  const colors = isDarkMode ? darkColors : lightColors;
  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme, colors, fonts }}>
      {children}
    </ThemeContext.Provider>
  );
};
