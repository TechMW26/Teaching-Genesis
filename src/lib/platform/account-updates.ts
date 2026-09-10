// Firebase transactions may first receive null while the SDK warms its cache.
// Return null to let the server compare/retry; undefined would abort immediately.
export function updateAccountRecord(
  current: Record<string, unknown> | null,
  patch: Record<string, unknown>,
) {
  return current === null
    ? null
    : { ...current, ...patch, version: Number(current.version) + 1 };
}
export function rotatePasswordRecord(
  current: Record<string, unknown> | null,
  expectedHash: string,
  nextHash: string,
) {
  if (current === null) return null;
  if (current.passwordHash !== expectedHash) return undefined;
  return updateAccountRecord(current, { passwordHash: nextHash });
}
