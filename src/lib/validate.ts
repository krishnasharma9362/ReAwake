/** Small input guards used before any value reaches storage or a server. */

export function cleanCode(raw: string, max = 20): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, max);
}

export function isValidCode(raw: string): boolean {
  const code = cleanCode(raw);
  return code.length >= 4 && code.length <= 20;
}

export function cleanLabel(raw: string, max = 40): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, max);
}

export function isValidEmail(raw: string): boolean {
  const value = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function safeJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}