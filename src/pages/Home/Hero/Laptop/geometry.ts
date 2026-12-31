import * as THREE from "three";

// Rounded rectangle centred on the origin. `notch` cuts the shallow scoop in
// the front edge of the base where the thumb opens the lid.
export function roundedRect(w: number, h: number, r: number, notch?: { w: number; d: number }) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  if (notch) {
    s.lineTo(-notch.w / 2, -h / 2);
    s.quadraticCurveTo(0, -h / 2 + notch.d * 2, notch.w / 2, -h / 2);
  }
  s.lineTo(w / 2 - r, -h / 2);
  s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w / 2, h / 2 - r);
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w / 2 + r, h / 2);
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w / 2, -h / 2 + r);
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, (3 * Math.PI) / 2, false);
  return s;
}

// A w x h rounded slab `thick` deep along +z, with softly rounded edges that
// stay inside the outline.
export function slab(w: number, h: number, r: number, thick: number, notch?: { w: number; d: number }, segments = 16) {
  const b = Math.min(0.015, thick / 3);
  const geo = new THREE.ExtrudeGeometry(roundedRect(w - 2 * b, h - 2 * b, Math.max(r - b, 0.001), notch), {
    depth: thick - 2 * b,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: segments,
  });
  geo.translate(0, 0, b);
  return geo;
}

// The same slab lying flat: its outline on the xz plane (h along z, the
// shape's top edge towards -z) and its thickness going up from y = 0.
export const flatSlab = (...args: Parameters<typeof slab>) => slab(...args).rotateX(-Math.PI / 2);
