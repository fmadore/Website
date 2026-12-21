/**
 * Whether a click asks the browser for something other than following the link
 * here: a new tab, a new window, a download. A handler that intercepts links
 * must let these through untouched.
 */
export function isModifiedClick(
	event: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>
): boolean {
	return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}
