import { selectForOS, IOS_BUDGET } from '../budget';

const now = new Date('2026-10-30T00:00:00Z');
const alert = (min, key, step = 0) => ({ key, step, fireAt: new Date(now.getTime() + min * 60000) });

test('iOS budget is 60', () => expect(IOS_BUDGET).toBe(60));

test('200 alerts, budget 60 → soonest 60', () => {
  const all = Array.from({ length: 200 }, (_, i) => alert(200 - i, `k${i}`));
  const picked = selectForOS(all, 60, now);
  expect(picked).toHaveLength(60);
  expect(Math.max(...picked.map((a) => a.fireAt - now))).toBe(60 * 60000);
});

test('nag of an earlier reminder beats a later main alert', () => {
  const picked = selectForOS([alert(30, 'later-main'), alert(10, 'early-main'), alert(11, 'early-nag', 1)], 2, now);
  expect(picked.map((a) => a.key)).toEqual(['early-main', 'early-nag']);
});

test('null budget keeps all', () => {
  expect(selectForOS([alert(1, 'a'), alert(2, 'b'), alert(3, 'c')], null, now)).toHaveLength(3);
});

test('past alerts excluded', () => {
  expect(selectForOS([alert(-1, 'past'), alert(0, 'now'), alert(1, 'future')], null, now).map((a) => a.key)).toEqual(['future']);
});
