const union = (a = [], b = []) => [...new Set([...a, ...b])].sort();

/**
 * Last writer wins per document; completions are unioned so a Done on any device survives.
 * Ties go to the remote copy (so every device converges), except that a tombstone always wins a tie.
 */
export function mergeReminder(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const lt = local.updatedAt || '';
  const rt = remote.updatedAt || '';
  let winner;
  if (lt === rt) winner = local.deleted && !remote.deleted ? local : remote;
  else winner = lt > rt ? local : remote;
  // Undo records the removed completion in `uncompleted`, so the union can't bring it back.
  const uncompleted = union(local.uncompleted, remote.uncompleted);
  const removed = new Set(uncompleted);
  const completions = union(local.completions, remote.completions).filter((c) => !removed.has(c));
  return uncompleted.length ? { ...winner, completions, uncompleted } : { ...winner, completions };
}

// Key-order independent comparison (Firestore doesn't preserve field order).
const stable = (v) => (Array.isArray(v) ? v.map(stable)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, stable(v[k])]))
    : v);
const sameDoc = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

/** Merge whole collections; `toPush` = merged docs the remote doesn't already hold verbatim. */
export function mergeAll(localMap, remoteMap) {
  const merged = {};
  const toPush = [];
  for (const id of new Set([...Object.keys(localMap), ...Object.keys(remoteMap)])) {
    const m = mergeReminder(localMap[id], remoteMap[id]);
    merged[id] = m;
    if (!remoteMap[id] || !sameDoc(m, remoteMap[id])) toPush.push(m);
  }
  return { merged, toPush };
}
