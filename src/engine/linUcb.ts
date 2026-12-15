import type {
  ArmScoreBreakdown,
  InterventionArm,
  RewardSignalInput,
} from './types';

export const ARM_LABELS: Record<InterventionArm, string> = {
  0: 'Silent Pass-Through',
  1: 'Haptic "Breath" Pulse',
  2: 'Mindful Friction Overlay',
  3: 'Presence Ring Glow',
};

export interface LinUcbState {
  dimension: number;
  alpha: number;
  matricesA: Record<InterventionArm, number[][]>;
  vectorsB: Record<InterventionArm, number[]>;
  armPullCounts: Record<InterventionArm, number>;
}

/**
 * Creates a d x d identity matrix.
 */
export function createIdentityMatrix(size: number): number[][] {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))
  );
}

/**
 * Inverts a square positive-definite matrix using Gauss-Jordan elimination
 * with partial pivoting.
 */
export function invertMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const augmented = matrix.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(augmented[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(augmented[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }

    if (pivotRow !== col) {
      const temp = augmented[col];
      augmented[col] = augmented[pivotRow];
      augmented[pivotRow] = temp;
    }

    const pivot =
      Math.abs(augmented[col][col]) < 1e-9 ? 1e-9 : augmented[col][col];
    for (let j = 0; j < 2 * n; j++) {
      augmented[col][j] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = augmented[r][col];
      for (let j = 0; j < 2 * n; j++) {
        augmented[r][j] -= factor * augmented[col][j];
      }
    }
  }

  return augmented.map((row) => row.slice(n));
}

export function matVecMul(matrix: number[][], vector: number[]): number[] {
  return matrix.map((row) =>
    row.reduce((sum, val, idx) => sum + val * vector[idx], 0)
  );
}

export function dotProduct(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

/**
 * Disjoint LinUCB Contextual Multi-Armed Bandit (Blueprint Section 2.4).
 *
 * Models expected reward per arm: E[r(t) | a, x(t)] = x(t)^T * theta_a
 * Selection: argmax_a [ x^T * theta_hat_a + alpha * sqrt(x^T * A_a^-1 * x) ]
 */
export class DisjointLinUCB {
  private readonly dimension: number;
  private readonly defaultAlpha: number;
  private matricesA: Map<InterventionArm, number[][]>;
  private vectorsB: Map<InterventionArm, number[]>;
  private armPullCounts: Map<InterventionArm, number>;

  constructor(dimension = 4, alpha = 0.25) {
    this.dimension = dimension;
    this.defaultAlpha = alpha;
    this.matricesA = new Map();
    this.vectorsB = new Map();
    this.armPullCounts = new Map();
    this.reset();
  }

  public reset(): void {
    const arms: InterventionArm[] = [0, 1, 2, 3];
    for (const arm of arms) {
      this.matricesA.set(arm, createIdentityMatrix(this.dimension));
      this.vectorsB.set(arm, Array(this.dimension).fill(0));
      this.armPullCounts.set(arm, 0);
    }
    // Gentle safe priors so cold-start exploitation (alpha = 0) selects a valid nudge
    // rather than an arbitrary tie-break.
    this.vectorsB.set(1, [0.35, 0.15, 0.05, 0.1].slice(0, this.dimension));
    this.vectorsB.set(2, [0.25, 0.2, 0.05, 0.15].slice(0, this.dimension));
    this.vectorsB.set(3, [0.18, 0.05, 0.05, 0.05].slice(0, this.dimension));
  }

  /**
   * Computes scalar reward 90 seconds post-nudge (Section 2.4):
   * r(t) = w1 * LockSpeedDelta + w2 * SocialEngagementReturn - w3 * UserDismissalPenalty
   */
  public static computeReward(
    signal: RewardSignalInput,
    weights = { w1: 1.0, w2: 1.0, w3: 1.0 }
  ): number {
    const lockSpeedDelta = signal.lockedWithin8s ? 1.0 : 0.0;
    const socialEngagementReturn = signal.conversationalGestureReturn ? 0.5 : 0.0;
    const dismissalPenalty = signal.dismissedAndScrolledOver30s ? 1.2 : 0.0;
    return (
      weights.w1 * lockSpeedDelta +
      weights.w2 * socialEngagementReturn -
      weights.w3 * dismissalPenalty
    );
  }

  public selectArm(
    context: number[],
    options?: { alphaOverride?: number; allowedArms?: InterventionArm[] }
  ): { bestArm: InterventionArm; scores: ArmScoreBreakdown[] } {
    const alpha = options?.alphaOverride ?? this.defaultAlpha;
    const allowedSet = new Set<InterventionArm>(
      options?.allowedArms ?? [0, 1, 2, 3]
    );

    const scores: ArmScoreBreakdown[] = [];
    let bestArm: InterventionArm = allowedSet.has(1) ? 1 : 0;
    let bestUcb = -Infinity;

    const arms: InterventionArm[] = [0, 1, 2, 3];
    for (const arm of arms) {
      const aMatrix = this.matricesA.get(arm)!;
      const bVec = this.vectorsB.get(arm)!;
      const aInv = invertMatrix(aMatrix);
      const thetaHat = matVecMul(aInv, bVec);

      const exploitation = dotProduct(thetaHat, context);
      const aInvX = matVecMul(aInv, context);
      const variance = Math.max(0, dotProduct(context, aInvX));
      const exploration = alpha * Math.sqrt(variance);
      const ucbScore = exploitation + exploration;

      scores.push({
        arm,
        label: ARM_LABELS[arm],
        exploitation,
        exploration,
        ucbScore,
      });

      if (allowedSet.has(arm) && ucbScore > bestUcb) {
        bestUcb = ucbScore;
        bestArm = arm;
      }
    }

    return { bestArm, scores };
  }

  public update(arm: InterventionArm, context: number[], reward: number): void {
    const aMatrix = this.matricesA.get(arm)!;
    const bVec = this.vectorsB.get(arm)!;

    for (let i = 0; i < this.dimension; i++) {
      bVec[i] += reward * context[i];
      for (let j = 0; j < this.dimension; j++) {
        aMatrix[i][j] += context[i] * context[j];
      }
    }

    this.armPullCounts.set(arm, (this.armPullCounts.get(arm) ?? 0) + 1);
  }

  public getArmWeights(arm: InterventionArm): number[] {
    const aInv = invertMatrix(this.matricesA.get(arm)!);
    return matVecMul(aInv, this.vectorsB.get(arm)!);
  }

  public exportState(): LinUcbState {
    return {
      dimension: this.dimension,
      alpha: this.defaultAlpha,
      matricesA: {
        0: this.matricesA.get(0)!.map((r) => [...r]),
        1: this.matricesA.get(1)!.map((r) => [...r]),
        2: this.matricesA.get(2)!.map((r) => [...r]),
        3: this.matricesA.get(3)!.map((r) => [...r]),
      },
      vectorsB: {
        0: [...this.vectorsB.get(0)!],
        1: [...this.vectorsB.get(1)!],
        2: [...this.vectorsB.get(2)!],
        3: [...this.vectorsB.get(3)!],
      },
      armPullCounts: {
        0: this.armPullCounts.get(0) ?? 0,
        1: this.armPullCounts.get(1) ?? 0,
        2: this.armPullCounts.get(2) ?? 0,
        3: this.armPullCounts.get(3) ?? 0,
      },
    };
  }
}
