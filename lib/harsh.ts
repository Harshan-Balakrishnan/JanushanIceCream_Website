// The original 1254px artwork is never rewritten. A few enclosed areas of
// paper (between the saluting arm and head, for example) need separate seeds.
const openings: Record<string, [number, number][]> = {
  independence: [[204,518]],
  newyear: [[190,434]],
  halloween: [[268,666],[918,528]],
  pongal: [[138,478]],
  valentine: [[482,532]],
};

export function renderHarshPaper(rgba: Uint8ClampedArray, side: number, theme: string) {
  if (!Number.isInteger(side) || side < 1 || side > 768 || rgba.length !== side * side * 4) return;
  const queue = new Int32Array(side * side);
  let head = 0, tail = 0;
  const visit = (index: number) => {
    const offset = 4 * index;
    if (rgba[offset+3] === 0) return;
    const r = rgba[offset], g = rgba[offset+1], b = rgba[offset+2];
    const min = Math.min(r,g,b);
    if (min < 160 || Math.max(r,g,b) - min > 35) return;
    rgba[offset+3] = 0;
    queue[tail++] = index;
  };
  for (let x=0; x<side; x++) {
    visit(x);
    visit(side*side-1-x);
    visit(x*side);
    visit((x+1)*side-1);
  }
  for (const [x,y] of openings[theme] ?? []) {
    visit(Math.floor(y*side/1254)*side + Math.floor(x*side/1254));
  }
  while (head < tail) {
    const i = queue[head++];
    if (i >= side) visit(i-side);
    if (i+side < queue.length) visit(i+side);
    if (i%side > 0) visit(i-1);
    if (i%side < side-1) visit(i+1);
  }
}
