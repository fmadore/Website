import { addIcon } from '@iconify/svelte';
import { BUNDLED_ICONS } from './iconSet';

/**
 * Register every bundled icon for string-based usage. Called once at app
 * startup (+layout.svelte). To draw a new one, add it to `iconSet.ts`.
 */
export function registerIcons(): void {
	for (const [name, icon] of Object.entries(BUNDLED_ICONS)) addIcon(name, icon);
}
