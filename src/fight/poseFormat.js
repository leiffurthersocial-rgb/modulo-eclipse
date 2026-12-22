// Pose layout: torso xyz, head xyz, right arm (swing, twist, out), elbow, left arm, elbow, right leg (swing, out), knee, left leg, knee, root xyz, hip height (0 = stand on the floor)
export const pose = (T, H, R, re, L, le, A, rk, B, lk, root = [0, 0, 0], h = 0) => [
  ...T,
  ...H,
  ...R,
  re,
  ...L,
  le,
  ...A,
  rk,
  ...B,
  lk,
  ...root,
  h,
];
