import { getStateFromPath } from '@react-navigation/native';
import { linking } from '../linking';

const route = (path) => {
  const s = getStateFromPath(path, linking.config);
  return s.routes[s.routes.length - 1];
};

test('uses the nudge scheme', () => {
  expect(linking.prefixes).toContain('nudge://');
});

test('nudge://add opens the Add modal', () => {
  expect(route('add')).toMatchObject({ name: 'Add' });
});

test('nudge://reminder/<id> opens the editor for that reminder', () => {
  expect(route('reminder/r1')).toMatchObject({ name: 'Add', params: { id: 'r1' } });
});

test('nudge://habit/<id> opens the habit tracker', () => {
  expect(route('habit/h1')).toMatchObject({ name: 'Habit', params: { id: 'h1' } });
});
