export type HeaderEnvironment = Record<string, string | undefined>;

export type SecurityHeader = { key: string; value: string };

export function buildContentSecurityPolicy(
  env?: HeaderEnvironment,
  options?: { production?: boolean },
): string;

export function buildSecurityHeaders(
  env?: HeaderEnvironment,
  options?: { production?: boolean },
): SecurityHeader[];
