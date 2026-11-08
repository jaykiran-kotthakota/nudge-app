const initialsOf = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'Y';

/** What the Profile screen shows. Signed-out and anonymous users are "local" (this phone only). */
export function profileSummary({ user, displayName, reminders }) {
  const google = !!user && !user.isAnonymous;
  const name = (displayName || '').trim() || (google && user.displayName) || 'You';
  const live = reminders.filter((r) => !r.deleted);
  const created = google && user.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toISOString()
    : reminders.map((r) => r.createdAt).filter(Boolean).sort()[0] || null;
  return {
    name,
    email: google ? user.email || null : null,
    photo: google ? user.photoURL || null : null,
    method: google ? 'google' : 'local',
    initials: initialsOf(name),
    memberSince: created,
    counts: { reminders: live.filter((r) => !r.recurrence).length, habits: live.filter((r) => r.recurrence).length },
  };
}
