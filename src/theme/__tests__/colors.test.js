import { lightColors, darkColors } from '../colors';

test('light and dark palettes share the same keys', () => {
  expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
});

test('primary is Nudge indigo', () => {
  expect(lightColors.primary).toBe('#3D4A8F');
  expect(darkColors.primary).toBe('#8C97E0');
});
