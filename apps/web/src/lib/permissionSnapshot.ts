/**
 * Browser permission probe for mic/camera (no capture).
 * Safari often lacks Permissions API for camera/mic — treat as "unknown".
 */
export type PermissionStateName = PermissionState | "unknown";

export interface MediaPermissionSnapshot {
  microphone: PermissionStateName;
  camera: PermissionStateName;
}

async function queryOne(name: "microphone" | "camera"): Promise<PermissionStateName> {
  try {
    // Chromium supports { name: 'microphone' | 'camera' }; Safari may throw — return unknown.
    const q = await navigator.permissions.query({ name } as PermissionDescriptor);
    return q.state;
  } catch {
    return "unknown";
  }
}

/** Non-throwing; safe to call on every render. */
export async function getPermissionSnapshot(): Promise<MediaPermissionSnapshot> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) {
    return { microphone: "unknown", camera: "unknown" };
  }
  const [microphone, camera] = await Promise.all([queryOne("microphone"), queryOne("camera")]);
  return { microphone, camera };
}
