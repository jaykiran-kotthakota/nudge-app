import React from 'react';
import { FlexWidget, TextWidget, ListWidget } from 'react-native-android-widget';
import { lightColors, darkColors } from '../theme/colors';

const SANS = 'Inter_400Regular';
const SEMI = 'Inter_600SemiBold';

const open = (uri) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } });

function Shell({ c, children }) {
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg, borderRadius: 20, padding: 14, flexDirection: 'column' }}>
      {children}
    </FlexWidget>
  );
}

function Header({ c, title, sub }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
      <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} {...open('nudge://')}>
        <TextWidget text={title} style={{ fontFamily: SEMI, fontSize: 15, color: c.text }} />
        {sub ? <TextWidget text={` · ${sub}`} style={{ fontFamily: SANS, fontSize: 13, color: c.textMuted }} maxLines={1} truncate="END" /> : null}
      </FlexWidget>
      <FlexWidget style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Add reminder" {...open('nudge://add')}>
        <TextWidget text="+" style={{ fontFamily: SEMI, fontSize: 18, color: c.onPrimary }} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Outline square, or a filled accent square with a tick. */
function Checkbox({ c, checked, keyFor }) {
  const box = checked
    ? { backgroundColor: c.primary, borderColor: c.primary }
    : { borderColor: c.textMuted };
  return (
    <FlexWidget
      style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginRight: 10, ...box }}
      accessibilityLabel={checked ? 'Done' : 'Mark done'}
      {...(checked ? {} : { clickAction: 'COMPLETE', clickActionData: { key: keyFor } })}
    >
      {checked ? <TextWidget text="✓" style={{ fontFamily: SEMI, fontSize: 13, color: c.onPrimary }} /> : <TextWidget text=" " style={{ fontSize: 13 }} />}
    </FlexWidget>
  );
}

function Row({ c, item, checked, uri, right, danger }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
      <Checkbox c={c} checked={checked} keyFor={item.key} />
      <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} {...open(uri)}>
        <TextWidget text={item.title || 'Untitled'} maxLines={1} truncate="END" style={{ flex: 1, fontFamily: SANS, fontSize: 14, color: checked ? c.textFaint : c.text }} />
        {right ? <TextWidget text={right} maxLines={1} style={{ fontFamily: SANS, fontSize: 13, color: danger ? c.danger : c.textMuted, marginLeft: 8 }} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}

function Empty({ c, text, cta, uri }) {
  return (
    <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }} {...open(uri)}>
      <TextWidget text={text} style={{ fontFamily: SANS, fontSize: 14, color: c.textMuted, textAlign: 'center' }} />
      <FlexWidget style={{ marginTop: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: c.primaryMuted.startsWith('#') ? c.primaryMuted : c.surfaceAlt }}>
        <TextWidget text={cta} style={{ fontFamily: SEMI, fontSize: 13, color: c.primary }} />
      </FlexWidget>
    </FlexWidget>
  );
}

function More({ c, more }) {
  if (!more) return null;
  return <TextWidget text={`+${more} more`} style={{ fontFamily: SANS, fontSize: 13, color: c.textMuted, marginTop: 4 }} {...open('nudge://')} />;
}

export function TodayWidget({ data, c }) {
  return (
    <Shell c={c}>
      <Header c={c} title="Today" sub={data.totalCount ? `${data.doneCount} of ${data.totalCount} done` : null} />
      {data.items.length === 0 ? (
        <Empty c={c} text={data.empty ? 'Nothing due today' : 'All done for today'} cta="Add a reminder" uri="nudge://add" />
      ) : (
        <ListWidget style={{ height: 'match_parent', width: 'match_parent' }}>
          {data.items.map((it) => (
            <Row key={it.key} c={c} item={it} checked={false} uri={`nudge://reminder/${it.id}`} right={it.time} danger={it.overdue} />
          ))}
          {data.more ? <More c={c} more={data.more} /> : null}
        </ListWidget>
      )}
    </Shell>
  );
}

export function HabitsWidget({ data, c }) {
  const left = data.items.filter((i) => !i.doneToday).length;
  return (
    <Shell c={c}>
      <Header c={c} title="Habits" sub={data.items.length ? `${left} left` : null} />
      {data.empty ? (
        <Empty c={c} text="No habits today" cta="Start a habit" uri="nudge://add" />
      ) : (
        <ListWidget style={{ height: 'match_parent', width: 'match_parent' }}>
          {data.items.map((it) => (
            <Row key={it.key} c={c} item={it} checked={it.doneToday} uri={`nudge://habit/${it.id}`} right={it.streak ? `${it.streak}🔥` : it.time} />
          ))}
          {data.more ? <More c={c} more={data.more} /> : null}
        </ListWidget>
      )}
    </Shell>
  );
}

export function NextUpWidget({ data, c }) {
  return (
    <Shell c={c}>
      <Header c={c} title="Next up" sub={data.countToday ? `${data.countToday} today` : null} />
      {data.next ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column', justifyContent: 'center' }} {...open(`nudge://reminder/${data.next.id}`)}>
          <TextWidget text={data.next.title || 'Untitled'} maxLines={2} truncate="END" style={{ fontFamily: SEMI, fontSize: 15, color: c.text }} />
          <TextWidget text={data.next.whenLabel} maxLines={1} style={{ fontFamily: SANS, fontSize: 13, color: c.textMuted, marginTop: 2 }} />
        </FlexWidget>
      ) : (
        <Empty c={c} text="You're all clear" cta="Add a reminder" uri="nudge://add" />
      )}
    </Shell>
  );
}

const VIEWS = { NudgeToday: TodayWidget, NudgeHabits: HabitsWidget, NudgeQuickAdd: NextUpWidget };

/** Light and dark trees; the launcher picks by system theme. */
export function renderNudgeWidget(name, data) {
  const View = VIEWS[name];
  if (!View) return null;
  return { light: <View data={data} c={lightColors} />, dark: <View data={data} c={darkColors} /> };
}
