import type { PermissionState } from "./reliability";

/** One short word for a permission state, used by every status row. */
export function permissionText(state: PermissionState): string {
  if (state === "granted") return "allowed";
  if (state === "denied") return "blocked";
  if (state === "undetermined") return "not asked yet";
  return "cannot read on this device";
}
