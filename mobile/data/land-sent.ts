type Row = { id: string; rowId?: string };

/**
 * A message on its way becomes the server's, on the row it already had.
 *
 * The row is known by its first id: a new one would be a new row to the list,
 * which built the bubble again from nothing and cut its way up from the
 * composer in half, however fast the answer. When the live copy got here first
 * it is the one that stays, on that same row.
 */
export function landSent<M extends Row>(list: M[], tempId: string, landed: M): M[] {
  if (list.some((m) => m.id === landed.id)) {
    const waiting = list.some((m) => m.id === tempId);
    if (!waiting) return list;
    return list.filter((m) => m.id !== tempId).map((m) => (m.id === landed.id ? { ...m, rowId: tempId } : m));
  }
  return list.map((m) => (m.id === tempId ? { ...landed, rowId: tempId } : m));
}

/** What a list knows a message by. */
export const rowKey = (m: Row): string => m.rowId ?? m.id;
