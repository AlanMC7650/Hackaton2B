/**
 * Generates Laplace noise Lap(0, sensitivity / epsilon) for differential privacy (RNF-4).
 */
export function laplaceNoise(sensitivity = 1, epsilon = 1.0): number {
  const scale = sensitivity / Math.max(epsilon, 0.01);
  const u = Math.random() - 0.5;
  const clamped = Math.max(-0.499999, Math.min(0.499999, u));
  return -scale * Math.sign(clamped) * Math.log(1 - 2 * Math.abs(clamped));
}

export function privatizeCount(exactCount: number, epsilon = 1.0): number {
  const noisy = exactCount + laplaceNoise(1, epsilon);
  return Math.max(0, Math.round(noisy));
}
