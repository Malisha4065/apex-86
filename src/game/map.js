// Fits the shape of a circuit into a square, for the maps on screen.
export function fitMap(points, size, margin) {
  const [xs, zs] = [0, 1].map((k) => points.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, -Infinity]));
  const scale = (size - margin * 2) / Math.max(xs[1] - xs[0], zs[1] - zs[0]);
  const at = (x, z) => [size / 2 + (x - (xs[0] + xs[1]) / 2) * scale, size / 2 + (z - (zs[0] + zs[1]) / 2) * scale];
  const outline = new Path2D();
  for (const p of points) outline.lineTo(...at(p[0], p[1]));
  outline.closePath();
  return { at, outline };
}
export function drawOutline(ctx, outline, thick) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,14,48,.75)';
  ctx.lineWidth = thick * 2.6;
  ctx.stroke(outline);
  ctx.strokeStyle = '#fff4de';
  ctx.lineWidth = thick;
  ctx.stroke(outline);
}
