// Hermes (Android release builds) has no global `crypto`; uuid v14 needs crypto.getRandomValues.
jest.mock('expo-crypto', () => ({ getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) & 255; return a; } }));

test('installs crypto.getRandomValues when the runtime lacks it, so uuid works', () => {
  const saved = global.crypto;
  delete global.crypto;
  try {
    jest.isolateModules(() => {
      require('../crypto');
      const { v7 } = require('uuid');
      expect(v7()).toMatch(/^[0-9a-f-]{36}$/);
    });
  } finally {
    global.crypto = saved;
  }
});
