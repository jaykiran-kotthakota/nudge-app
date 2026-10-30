// Web has no OS-level scheduled notifications (Plan 2 adds server push).
// While the tab is open we fire them ourselves with timers.
const timers = new Map();
const MAX_TIMEOUT = 2 ** 31 - 1;
const deliveries = [];

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

export const adapter = {
  budget: null,

  async pendingKeys() {
    return [...timers.keys()];
  },

  async schedule(a) {
    const delay = a.fireAt.getTime() - Date.now();
    if (delay > MAX_TIMEOUT) return; // resync picks it up later
    timers.set(a.key, setTimeout(() => {
      timers.delete(a.key);
      deliveries.push({ key: a.key, scheduledAt: a.fireAt.toISOString(), deliveredAt: new Date().toISOString() });
      if (supported() && Notification.permission === 'granted') {
        new Notification(a.title, { body: a.body, tag: a.key, data: { key: a.key } });
      }
    }, Math.max(0, delay)));
  },

  async cancel(key) {
    clearTimeout(timers.get(key));
    timers.delete(key);
  },

  async presented() {
    return deliveries.splice(0);
  },

  async capability() {
    return { notifications: supported() && Notification.permission === 'granted', exactAlarms: true, batteryUnrestricted: true };
  },
};
