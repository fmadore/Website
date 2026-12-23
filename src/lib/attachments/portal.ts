import type { Attachment } from 'svelte/attachments';

/** Moves an element to the end of `<body>`, out of its ancestors' clipping. */
export const portal: Attachment<HTMLElement> = (node) => {
	document.body.appendChild(node);
	node.hidden = false;

	return () => {
		// requestAnimationFrame avoids focus issues during teardown.
		requestAnimationFrame(() => node.remove());
	};
};
