export interface Camera {
  /** World coordinate (in tiles) shown at the viewport's top-left. */
  x: number;
  y: number;
  /** Pixels per tile. */
  zoom: number;
}

export function screenToWorld(cam: Camera, sx: number, sy: number): { x: number; y: number } {
  return { x: cam.x + sx / cam.zoom, y: cam.y + sy / cam.zoom };
}

/** Center the map and pick a zoom that fits it entirely in the viewport. */
export function fitCamera(cam: Camera, viewW: number, viewH: number, mapW: number, mapH: number): void {
  cam.zoom = Math.max(0.5, Math.min(viewW / mapW, viewH / mapH));
  cam.x = (mapW - viewW / cam.zoom) / 2;
  cam.y = (mapH - viewH / cam.zoom) / 2;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Keep the view over the map (or centered when the map is smaller than view). */
export function clampCamera(cam: Camera, viewW: number, viewH: number, mapW: number, mapH: number): void {
  const spanX = viewW / cam.zoom;
  const spanY = viewH / cam.zoom;
  cam.x = spanX >= mapW ? (mapW - spanX) / 2 : clamp(cam.x, 0, mapW - spanX);
  cam.y = spanY >= mapH ? (mapH - spanY) / 2 : clamp(cam.y, 0, mapH - spanY);
}
