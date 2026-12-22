/** True when a key press belongs to a text field, menu or dialog rather than to the map. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.closest('[role="dialog"], [role="menu"], [data-radix-popper-content-wrapper]') !== null
  );
}
