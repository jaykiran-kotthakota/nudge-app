import { Platform } from 'react-native';
import { repo } from '../data/repo';
import { deviceTz } from '../core/model';
import { todayWidgetData, habitsWidgetData, nextUpWidgetData } from './data';
import { renderNudgeWidget } from './NudgeWidget';

export const WIDGET_NAMES = ['NudgeToday', 'NudgeHabits', 'NudgeQuickAdd'];
const DATA = { NudgeToday: todayWidgetData, NudgeHabits: habitsWidgetData, NudgeQuickAdd: nextUpWidgetData };

/** The widget tree for `name` from the current repo contents. */
export async function buildWidget(name) {
  const fn = DATA[name];
  if (!fn) return null;
  return renderNudgeWidget(name, fn(await repo.all(), new Date(), deviceTz()));
}

/** Redraw every Nudge widget on the home screen. No-op off Android. */
export async function refreshWidgets() {
  if (Platform.OS !== 'android') return;
  const { requestWidgetUpdate } = require('react-native-android-widget');
  await Promise.all(WIDGET_NAMES.map((widgetName) =>
    requestWidgetUpdate({ widgetName, renderWidget: () => buildWidget(widgetName) }).catch(() => {})));
}
