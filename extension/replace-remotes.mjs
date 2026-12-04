// Refresh the surrounding Remotes UI without disconnecting the live Basic
// provider controls. Removing them between pointerdown and click can discard
// the first deliberate Connect action (e.g. when Shelf focus triggers refresh).
export function replaceRemotesMarkup(main, markup) {
  const page = main.querySelector(':scope > .remotes-page');
  const stack = page?.querySelector(':scope > .remote-providers');
  if (!stack) {
    main.innerHTML = markup;
    return true;
  }
  const template = main.ownerDocument.createElement('template');
  template.innerHTML = markup;
  const next = template.content.firstElementChild;
  const slot = next?.querySelector(':scope > #basic-provider-slot');
  if (!slot) throw Error('Remotes markup is missing its Basic provider slot.');
  // The introduction precedes the stack. Refresh that and the Cloudflare/
  // recovery tail independently; never move the stack or any of its controls.
  const before = main.ownerDocument.createDocumentFragment();
  const after = main.ownerDocument.createDocumentFragment();
  while (next.firstChild !== slot) before.append(next.firstChild);
  while (slot.nextSibling) after.append(slot.nextSibling);
  while (stack.previousSibling) stack.previousSibling.remove();
  while (stack.nextSibling) stack.nextSibling.remove();
  page.insertBefore(before, stack);
  page.append(after);
  return false;
}
