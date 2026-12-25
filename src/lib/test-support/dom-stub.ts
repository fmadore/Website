/**
 * As much of the DOM as the PDF export reads (`pdfRichText.ts` and
 * `pdfCvLayout.ts`), so that its tests run in plain Node like every other
 * utility's. `querySelectorAll` knows the selectors those two use: a tag, a
 * class, an attribute, and `:scope > ` in front of one.
 */
class StubText {
	readonly nodeType = 3;
	constructor(readonly textContent: string) {}
	copy(): StubText {
		return new StubText(this.textContent);
	}
}

class StubElement {
	readonly nodeType = 1;
	private parent: StubElement | null = null;

	constructor(
		readonly tagName: string,
		private readonly attributes: Record<string, string>,
		readonly childNodes: (StubElement | StubText)[]
	) {
		for (const child of childNodes) if (child instanceof StubElement) child.parent = this;
	}

	get textContent(): string {
		return this.childNodes.map((child) => child.textContent).join('');
	}

	readonly classList = {
		contains: (name: string) => (this.attributes.class ?? '').split(' ').includes(name)
	};

	hasAttribute(name: string): boolean {
		return name in this.attributes;
	}

	getAttribute(name: string): string | null {
		return this.attributes[name] ?? null;
	}

	copy(): StubElement {
		return new StubElement(
			this.tagName,
			this.attributes,
			this.childNodes.map((child) => child.copy())
		);
	}

	cloneNode(): StubElement {
		return this.copy();
	}

	contains(other: StubElement): boolean {
		return other === this || (other.parent !== null && this.contains(other.parent));
	}

	remove(): void {
		if (!this.parent) return;
		this.parent.childNodes.splice(this.parent.childNodes.indexOf(this), 1);
		this.parent = null;
	}

	querySelectorAll(selectors: string): StubElement[] {
		const within = (node: StubElement): StubElement[] =>
			node.childNodes.flatMap((child) =>
				child instanceof StubElement ? [child, ...within(child)] : []
			);
		return within(this).filter((el) =>
			selectors.split(',').some((selector) => el.matches(selector.trim(), this))
		);
	}

	private matches(selector: string, scope: StubElement): boolean {
		if (selector.startsWith(':scope > ')) {
			return this.parent === scope && this.matches(selector.slice(':scope > '.length), scope);
		}
		if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
		const attribute = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
		if (attribute) {
			const value = this.getAttribute(attribute[1]!);
			return attribute[2] === undefined ? value !== null : value === attribute[2];
		}
		return this.tagName === selector.toUpperCase();
	}
}

/** `<tag …attributes>…children</tag>`, a string child being its text. */
export function element(
	tag: string,
	attributes: Record<string, string>,
	...children: (Element | string)[]
): Element {
	const nodes = children.map((child) =>
		typeof child === 'string' ? new StubText(child) : (child as unknown as StubElement)
	);
	return new StubElement(tag.toUpperCase(), attributes, nodes) as unknown as Element;
}
