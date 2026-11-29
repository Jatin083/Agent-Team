/** Tasks hidden while their Undo toast is showing. Deleted for real when it expires. */
const hidden = new Set<number>();

export const isHidden = (id: number) => hidden.has(id);

export function hide(id: number) {
  hidden.add(id);
  window.dispatchEvent(new Event("tasks:changed"));
}

export function unhide(id: number) {
  hidden.delete(id);
  window.dispatchEvent(new Event("tasks:changed"));
}
