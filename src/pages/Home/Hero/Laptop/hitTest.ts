// Whether a point on screen (client px) lands on the 3D laptop. Set while the
// laptop is mounted; the background's easter egg uses it so a click on the
// laptop never also counts as a click on a tile behind it.
let test: ((x: number, y: number) => boolean) | null = null;

export const setLaptopHitTest = (fn: typeof test) => {
  test = fn;
};

export const hitsLaptop = (x: number, y: number) => test?.(x, y) ?? false;
