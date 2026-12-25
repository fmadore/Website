/**
 * How far down the window the sticky masthead reaches: 0 while it is scrolled
 * away, and in full screen, where it is not drawn. A card or a tooltip placed in
 * the window keeps below it.
 */
export function mastheadFoot(): number {
	if (document.fullscreenElement) return 0;
	const masthead = document.querySelector('.site-header');
	return Math.max(0, masthead?.getBoundingClientRect().bottom ?? 0);
}
