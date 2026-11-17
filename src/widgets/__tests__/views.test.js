import { renderNudgeWidget } from '../NudgeWidget';
import { lightColors, darkColors } from '../../theme/colors';

jest.mock('react-native-android-widget', () => {
  const c = (name) => { const f = () => null; f.displayName = name; return f; };
  return { FlexWidget: c('FlexWidget'), TextWidget: c('TextWidget'), ListWidget: c('ListWidget') };
});

// Expand our own function components down to library primitives.
function flatten(el, out = []) {
  if (el == null || typeof el !== 'object') return out;
  if (Array.isArray(el)) { el.forEach((e) => flatten(e, out)); return out; }
  if (typeof el.type === 'function' && !el.type.displayName) return flatten(el.type(el.props), out);
  out.push(el);
  flatten(el.props.children, out);
  return out;
}
const texts = (tree) => flatten(tree).filter((e) => e.type.displayName === 'TextWidget').map((e) => e.props.text);

const data = {
  items: [
    { id: 'a', key: 'a:1:0', title: 'Overdue thing', time: '7:00 AM', overdue: true, priority: 'high' },
    { id: 'b', key: 'b:1:0', title: 'Later', time: '3:00 PM', overdue: false, priority: 'normal' },
  ],
  more: 2, doneCount: 2, totalCount: 5, empty: false,
};

test('Today header, rows with ellipsis, danger time for overdue, +N more', () => {
  const { light } = renderNudgeWidget('NudgeToday', data);
  const t = texts(light);
  expect(t).toEqual(expect.arrayContaining(['Today', ' · 2 of 5 done', 'Overdue thing', '7:00 AM', '+2 more']));
  const nodes = flatten(light);
  const title = nodes.find((e) => e.props.text === 'Overdue thing');
  expect(title.props).toMatchObject({ maxLines: 1, truncate: 'END' });
  expect(nodes.find((e) => e.props.text === '7:00 AM').props.style.color).toBe(lightColors.danger);
  expect(nodes.find((e) => e.props.text === '3:00 PM').props.style.color).toBe(lightColors.textMuted);
  const box = nodes.find((e) => e.props.clickAction === 'COMPLETE');
  expect(box.props.clickActionData).toEqual({ key: 'a:1:0' });
  expect(nodes.some((e) => e.props.clickActionData?.uri === 'nudge://add')).toBe(true);
});

test('dark tree uses the dark palette', () => {
  const { dark } = renderNudgeWidget('NudgeToday', data);
  expect(flatten(dark)[0].props.style.backgroundColor).toBe(darkColors.bg);
});

test('empty states offer a button that opens the app', () => {
  for (const [name, d] of [['NudgeToday', { items: [], more: 0, doneCount: 0, totalCount: 0, empty: true }], ['NudgeHabits', { items: [], more: 0, empty: true }], ['NudgeQuickAdd', { next: null, countToday: 0 }]]) {
    const nodes = flatten(renderNudgeWidget(name, d).light);
    expect(nodes.some((e) => e.props.clickAction === 'OPEN_URI' && e.props.clickActionData.uri === 'nudge://add')).toBe(true);
  }
});

test('a habit done today shows a ticked, non-clickable box', () => {
  const nodes = flatten(renderNudgeWidget('NudgeHabits', { items: [{ id: 'h', key: 'h:1:0', title: 'Walk', time: '8:00 AM', doneToday: true, streak: 3 }], more: 0, empty: false }).light);
  expect(nodes.some((e) => e.props.text === '✓')).toBe(true);
  expect(nodes.some((e) => e.props.clickAction === 'COMPLETE')).toBe(false);
});
