/* Web Mercator, the projection map tiles use. "World" units run 0..1 across the whole map, both ways. */

const R = 6371.0088; // km

export function toWorld(lon: number, lat: number): { x: number; y: number } {
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return { x: (lon + 180) / 360, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
}

export function fromWorld(x: number, y: number): { lon: number; lat: number } {
  return { lon: x * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI };
}

/** Map pixels across the world at zoom z (512 px tiles, as MapLibre counts them). */
export const worldSize = (z: number) => 512 * 2 ** z;

/** Kilometres on the ground per map pixel, at a latitude and zoom. */
export function kmPerPx(lat: number, z: number): number {
  return (2 * Math.PI * R * Math.cos((lat * Math.PI) / 180)) / worldSize(z);
}

/** The zoom at which `px` pixels show `km` kilometres of ground at this latitude. */
export function zoomFor(km: number, px: number, lat: number): number {
  return Math.log2((2 * Math.PI * R * Math.cos((lat * Math.PI) / 180) * px) / (km * 512));
}

/** Great-circle distance in km. */
export function distanceKm(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const p = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * p) / 2) ** 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(((b.lon - a.lon) * p) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type View = { lon: number; lat: number; z: number };
export type Box = { x: number; y: number; width: number; height: number };

/** Where a place falls inside a map frame showing `view` at its centre (frame pixels at 100%). */
export function project(view: View, box: Box, lon: number, lat: number): { x: number; y: number } {
  const c = toWorld(view.lon, view.lat);
  const p = toWorld(lon, lat);
  const size = worldSize(view.z);
  return { x: box.x + box.width / 2 + (p.x - c.x) * size, y: box.y + box.height / 2 + (p.y - c.y) * size };
}

export function unproject(view: View, box: Box, x: number, y: number): { lon: number; lat: number } {
  const c = toWorld(view.lon, view.lat);
  const size = worldSize(view.z);
  return fromWorld(c.x + (x - box.x - box.width / 2) / size, c.y + (y - box.y - box.height / 2) / size);
}

/** Moving the map from one view to another moves every mark on it by the same rule: p' = p * k + t. */
export function between(from: View, to: View, box: Box): { k: number; tx: number; ty: number } {
  const k = 2 ** (to.z - from.z);
  const a = toWorld(from.lon, from.lat);
  const b = toWorld(to.lon, to.lat);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // a point at world w sits at c + (w - centre) * size; solve for the new position in terms of the old
  const size = worldSize(to.z);
  return { k, tx: cx - cx * k + (a.x - b.x) * size, ty: cy - cy * k + (a.y - b.y) * size };
}

export function niceCoord(lon: number, lat: number): string {
  const f = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}°${v >= 0 ? pos : neg}`;
  return `${f(lat, "N", "S")}, ${f(lon, "E", "W")}`;
}

export function niceKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km < 10 ? Number(km.toFixed(2)) : km < 100 ? Number(km.toFixed(1)) : Math.round(km).toLocaleString("en")} km`;
}
