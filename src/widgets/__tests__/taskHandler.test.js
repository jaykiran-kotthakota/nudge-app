import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

jest.mock('react-native-android-widget', () => {
  const c = (name) => { const f = () => null; f.displayName = name; return f; };
  return {
    FlexWidget: c('FlexWidget'), TextWidget: c('TextWidget'), ListWidget: c('ListWidget'), SvgWidget: c('SvgWidget'),
    requestWidgetUpdate: jest.fn(async () => {}),
    registerWidgetTaskHandler: jest.fn(),
  };
});
const mockPending = new Map();
jest.mock('../../notify/adapter', () => ({
  adapter: {
    budget: null,
    pendingKeys: async () => [...mockPending.keys()],
    schedule: async (a) => { mockPending.set(a.key, a); },
    cancel: async (key) => { mockPending.delete(key); },
    presented: async () => [],
    capability: async () => ({ notifications: true, exactAlarms: true, batteryUnrestricted: true }),
  },
}));

const { requestWidgetUpdate } = require('react-native-android-widget');
const { widgetTaskHandler } = require('../taskHandler');
const { refreshWidgets, WIDGET_NAMES } = require('../refresh');
const { todayWidgetData, habitsWidgetData } = require('../data');
const { repo } = require('../../data/repo');
const { makeReminder, deviceTz } = require('../../core/model');
const { currentOccurrenceKey } = require('../../core/selectors');
const { resync } = require('../../notify');
const { localString } = require('../../core/time');

const tz = deviceTz();
const NOW = new Date('2026-11-17T09:00:00Z');
const info = (widgetName) => ({ widgetName, widgetId: 1, width: 300, height: 200, screenInfo: {} });
const click = (clickAction, clickActionData) => ({ widgetInfo: info('NudgeToday'), widgetAction: 'WIDGET_CLICK', clickAction, clickActionData, renderWidget: jest.fn() });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask', 'clearTimeout', 'clearInterval'] });
  Platform.OS = 'android';
  await AsyncStorage.clear();
  mockPending.clear();
  requestWidgetUpdate.mockClear();
});
afterEach(() => jest.useRealTimers());

test('WIDGET_UPDATE for NudgeToday renders once with light and dark trees', async () => {
  const renderWidget = jest.fn();
  await widgetTaskHandler({ widgetInfo: info('NudgeToday'), widgetAction: 'WIDGET_UPDATE', renderWidget });
  expect(renderWidget).toHaveBeenCalledTimes(1);
  expect(renderWidget.mock.calls[0][0]).toEqual({ light: expect.anything(), dark: expect.anything() });
});

test('each widget renders on add, update and resize', async () => {
  for (const name of WIDGET_NAMES) {
    for (const widgetAction of ['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED']) {
      const renderWidget = jest.fn();
      await widgetTaskHandler({ widgetInfo: info(name), widgetAction, renderWidget });
      expect(renderWidget).toHaveBeenCalledTimes(1);
    }
  }
});

test('COMPLETE from a closed app completes the reminder, cancels its nags, and redraws all 3 widgets', async () => {
  const r = makeReminder({ id: 'r1', title: 'Pay rent', tz, dueLocal: localString(new Date(NOW.getTime() + 2 * 3600000), tz).slice(0, 16) });
  await repo.upsert(r);
  await resync();
  expect([...mockPending.keys()].some((k) => k.startsWith('r1:'))).toBe(true);
  const key = currentOccurrenceKey(r, NOW, tz);

  await widgetTaskHandler(click('COMPLETE', { key }));

  expect((await repo.get('r1')).status).toBe('done');
  expect([...mockPending.keys()].some((k) => k.startsWith('r1:'))).toBe(false);
  expect(requestWidgetUpdate.mock.calls.map(([a]) => a.widgetName).sort()).toEqual([...WIDGET_NAMES].sort());
  expect(todayWidgetData(await repo.all(), NOW, tz).items).toEqual([]);
});

test('completing a habit sets doneThrough and the habit is listed again tomorrow', async () => {
  const h = makeReminder({ id: 'h1', title: 'Walk', tz, dueLocal: '2026-11-01T08:00', recurrence: { freq: 'daily', interval: 1 } });
  await repo.upsert(h);
  await widgetTaskHandler(click('COMPLETE', { key: currentOccurrenceKey(h, NOW, tz) }));

  const after = await repo.get('h1');
  expect(after.doneThrough).toBeTruthy();
  expect(after.status).toBe('open');
  expect(habitsWidgetData([after], NOW, tz).items[0].doneToday).toBe(true);
  const tomorrow = new Date('2026-11-18T09:00:00Z');
  expect(habitsWidgetData([after], tomorrow, tz).items).toMatchObject([{ id: 'h1', doneToday: false }]);
});

test('an unknown clickAction does nothing and does not throw', async () => {
  await repo.upsert(makeReminder({ id: 'r2', title: 'x', tz, dueLocal: '2026-11-17T12:00' }));
  await expect(widgetTaskHandler(click('BOGUS', { key: 'r2:x:0' }))).resolves.toBeUndefined();
  expect((await repo.get('r2')).status).toBe('open');
  expect(requestWidgetUpdate).not.toHaveBeenCalled();
});

test('refreshWidgets is a no-op on web', async () => {
  Platform.OS = 'web';
  await refreshWidgets();
  expect(requestWidgetUpdate).not.toHaveBeenCalled();
});

test('refreshWidgets updates all 3 widgets on Android', async () => {
  await refreshWidgets();
  expect(requestWidgetUpdate).toHaveBeenCalledTimes(3);
  const tree = await requestWidgetUpdate.mock.calls[0][0].renderWidget(info('NudgeToday'));
  expect(tree).toEqual({ light: expect.anything(), dark: expect.anything() });
});

test('a notification Done action also redraws the widgets', async () => {
  const r = makeReminder({ id: 'r3', title: 'x', tz, dueLocal: localString(new Date(NOW.getTime() + 3600000), tz).slice(0, 16) });
  await repo.upsert(r);
  const { handleAction } = require('../../notify');
  await handleAction('done', currentOccurrenceKey(r, NOW, tz));
  expect(requestWidgetUpdate).toHaveBeenCalledTimes(3);
});
