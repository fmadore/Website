/**
 * The value of a `--name` option, in either spelling: `--name=value` or
 * `--name value`. Null when the option is absent.
 *
 * An option given without a value throws rather than reading as absent: the
 * scripts that write a report used to accept only the first spelling, so
 * `--report out.md` ran the whole check and wrote nothing.
 */
export function optionValue(args, name) {
	const flag = `--${name}`;
	const inline = args.find((arg) => arg.startsWith(`${flag}=`));
	const at = args.indexOf(flag);
	if (inline === undefined && at === -1) return null;

	const value = inline === undefined ? args[at + 1] : inline.slice(flag.length + 1);
	if (!value || (inline === undefined && value.startsWith('--'))) {
		throw new Error(`${flag} needs a value: ${flag}=<value> or ${flag} <value>`);
	}
	return value;
}
