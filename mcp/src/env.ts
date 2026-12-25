/**
 * A setting from the environment. An empty value counts as unset: Compose files
 * and the MCPB bundle's `${user_config.api_base}` pass `''` for a setting left
 * blank, which `??` would keep. As an address to bind, `''` means every
 * interface; as a number, zero.
 */
export const setting = (name: string): string | undefined => process.env[name]?.trim() || undefined;
