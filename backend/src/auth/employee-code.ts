export function normalizeEmployeeCode(value: string) {
  return value.trim().toUpperCase();
}

export function isValidEmployeeCode(value: string) {
  return /^[A-Z0-9_-]{1,32}$/.test(value);
}
