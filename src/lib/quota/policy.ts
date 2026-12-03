/**
 * Local Studio Capability Policy.
 * Currently configured for 100% Free, Zero-API, Unlimited On-Device Usage.
 * Keeping this policy boundary clean allows optional Pro/Team workspaces
 * or custom device limits later without refactoring the editor components.
 */

export type StudioPlanTier = "free" | "pro";

export interface StudioPolicy {
  tier: StudioPlanTier;
  /** True when all features run free locally with no API metering. */
  unlimitedLocalFree: boolean;
  maxBatchQueueSize: number;
  maxExportMegapixels: number;
  allowBatchActions: boolean;
  allowLosslessPngExport: boolean;
}

export const ACTIVE_STUDIO_POLICY: StudioPolicy = {
  tier: "free",
  unlimitedLocalFree: true,
  maxBatchQueueSize: 25,
  maxExportMegapixels: 64,
  allowBatchActions: true,
  allowLosslessPngExport: true,
};

export function canAddMoreToQueue(currentCount: number): boolean {
  return currentCount < ACTIVE_STUDIO_POLICY.maxBatchQueueSize;
}
