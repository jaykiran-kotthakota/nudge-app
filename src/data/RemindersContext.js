import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { repo } from './repo';
import { makeReminder, deviceTz } from '../core/model';
import { groupReminders, currentOccurrenceKey } from '../core/selectors';
import { resync, handleAction, capability } from '../notify';
import { startCloudSync, onSession } from '../sync';
import { registerDevice } from '../sync/devices';
import { refreshWidgets } from '../widgets/refresh';

const RemindersContext = createContext(null);
export const useReminders = () => useContext(RemindersContext);

const ALL_OK = { notifications: true, exactAlarms: true, batteryUnrestricted: true };

export function RemindersProvider({ children }) {
  const [reminders, setReminders] = useState([]);
  const [settings, setSettings] = useState(null);
  const [caps, setCaps] = useState(ALL_OK);
  const [now, setNow] = useState(() => new Date());

  const refresh = useCallback(async () => {
    const [all, s] = await Promise.all([repo.all(), repo.settings()]);
    setReminders(all);
    setSettings(s);
    setNow(new Date());
    capability().then(setCaps).catch(() => {});
  }, []);

  // Cloud sync is optional: without Firebase config or network the app stays local-only.
  const [cloud, setCloud] = useState(null);
  useEffect(() => {
    const off = onSession(setCloud);
    startCloudSync({ repo, onChange: () => refresh().then(resync).then(refreshWidgets).catch(() => {}) }).catch(() => {});
    return off;
  }, [refresh]);

  // The server decides whether to push to this device from its capabilities, so report them on change.
  useEffect(() => {
    if (cloud) registerDevice({ remote: cloud.remote, caps }).catch(() => {});
  }, [cloud, caps]);

  // Every foreground: reload, refill the OS queue, and re-check reliability (settings may have changed).
  useEffect(() => {
    refresh().then(resync).catch((e) => console.warn('initial resync failed', e));
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh().then(resync).catch((e) => console.warn('foreground resync failed', e));
    });
    const tick = setInterval(() => setNow(new Date()), 60000);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [refresh]);

  const after = useCallback(async () => {
    await resync();
    await refresh();
    refreshWidgets().catch(() => {});
  }, [refresh]);

  const save = useCallback(async (fields) => {
    const s = settings || (await repo.settings());
    const r = fields.id ? fields : makeReminder({ nag: s.defaultNag, ...fields });
    await repo.upsert(r);
    await after();
    return r;
  }, [after, settings]);

  const act = useCallback(async (actionId, r) => {
    await handleAction(actionId, currentOccurrenceKey(r, new Date(), deviceTz()));
    await refresh();
  }, [refresh]);

  const undo = useCallback(async (r) => {
    // Restore the pre-completion snapshot; record what was un-done so sync doesn't resurrect it.
    const current = await repo.get(r.id);
    const before = new Set(r.completions || []);
    const removed = (current?.completions || []).filter((c) => !before.has(c));
    await repo.upsert({ ...r, uncompleted: [...new Set([...(r.uncompleted || []), ...removed])] });
    await after();
  }, [after]);

  const remove = useCallback(async (id) => {
    await repo.remove(id);
    await after();
  }, [after]);

  const updateSettings = useCallback(async (patch) => {
    await repo.saveSettings(patch);
    await after();
  }, [after]);

  const value = useMemo(() => ({
    reminders,
    settings,
    caps,
    now,
    groups: groupReminders(reminders, now, deviceTz()),
    save,
    complete: (r) => act('done', r),
    snooze: (r, actionId = 'snooze60') => act(actionId, r),
    undo,
    remove,
    updateSettings,
    refresh,
    cloud,
  }), [reminders, settings, caps, now, save, act, undo, remove, updateSettings, refresh, cloud]);

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}
