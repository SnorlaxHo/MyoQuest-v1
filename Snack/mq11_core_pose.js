import { clamp } from './mq11_core_catalog';
const rad = n => n * Math.PI / 180;
export const names = ['ear', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];
export const links = [['ear', 'shoulder'], ['shoulder', 'elbow'], ['elbow', 'wrist'], ['shoulder', 'hip'], ['hip', 'knee'], ['knee', 'ankle']];
const point = (x, y) => ({
  x,
  y,
  v: 1
});
const offset = (p, len, deg) => point(p.x + len * Math.cos(rad(deg)), p.y + len * Math.sin(rad(deg)));
export function simPose(game, q) {
  const squat = game === 'frog' ? q : 0,
    curl = game === 'robo' ? q : 0;
  const ankle = point(.49, .92),
    knee = offset(ankle, .222, -90 + 25 * squat);
  const hip = offset(knee, .23, -95 - 48 * squat),
    shoulder = offset(hip, .27, -88 + 20 * squat);
  const ear = offset(shoulder, .105, -70),
    elbow = offset(shoulder, .17, 83 - 47 * squat);
  const wrist = offset(elbow, .17, 76 - 114 * curl - 80 * squat);
  return {
    aspect: 1,
    points: {
      ear,
      shoulder,
      elbow,
      wrist,
      hip,
      knee,
      ankle
    }
  };
}
export function jointAngle(a, b, c, aspect) {
  const x = (a.x - b.x) * aspect,
    y = a.y - b.y,
    u = (c.x - b.x) * aspect,
    v = c.y - b.y;
  const norm = Math.hypot(x, y) * Math.hypot(u, v);
  if (norm < .0001) return NaN;
  return Math.acos(clamp((x * u + y * v) / norm, -1, 1)) * 180 / Math.PI;
}
export function angles(pose, game) {
  if (!pose || !Number.isFinite(pose.aspect) || !(pose.aspect >= .2 && pose.aspect <= 5)) return null;
  const p = pose.points,
    keys = game === 'robo' ? ['shoulder', 'elbow', 'wrist'] : ['shoulder', 'hip', 'knee', 'ankle'];
  if (!keys.every(k => {
    const j = p?.[k];
    return j && [j.x, j.y, j.v].every(Number.isFinite) && j.v >= .55 && j.v <= 1 && j.x >= 0 && j.x <= 1 && j.y >= 0 && j.y <= 1;
  })) return null;
  const angle = (a, b, c) => jointAngle(p[a], p[b], p[c], pose.aspect);
  const main = game === 'robo' ? angle('shoulder', 'elbow', 'wrist') : angle('hip', 'knee', 'ankle');
  const hip = game === 'frog' ? angle('shoulder', 'hip', 'knee') : null;
  return Number.isFinite(main) && (hip === null || Number.isFinite(hip)) ? {
    main,
    hip
  } : null;
}
