// Hermes (Android/iOS release builds) has no global `crypto`, but uuid calls crypto.getRandomValues.
// Must be imported before any module that generates ids (see index.js).
import { getRandomValues } from 'expo-crypto';

if (typeof globalThis.crypto !== 'object' || globalThis.crypto === null) globalThis.crypto = {};
if (typeof globalThis.crypto.getRandomValues !== 'function') globalThis.crypto.getRandomValues = getRandomValues;
