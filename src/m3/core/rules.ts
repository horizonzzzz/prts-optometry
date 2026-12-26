export const RULES = Object.freeze({
  // 768 × 432 = 48 × 27 格，精确 16:9：横版跳跃的预判方向在水平轴。
  width: 768, height: 432, tile: 16, stepMs: 1000 / 60, maxSteps: 5,
  gravity: 0.6, jump: 9, maxFall: 9, runSpeed: 3.5,
  holdFrames: 4, cut: 1, jumpCutMultiplier: 0.64, coyoteFrames: 5, bufferFrames: 5,
  bodyWidth: 20, bodyHeight: 26,
  dashSpeed: 8.5, dashFrames: 13, dashCooldownFrames: 42, destrezaDashCooldownFrames: 20,
  maxHp: 3, invulnMs: 650,
  knockbackVx: 2.2, knockbackVy: -3.2,
  windForce: 1.05,
  climbSpeed: 2.6, climbHorizSpeed: 1.8, springJump: 12.8,
  updraftAccel: 0.95, updraftMaxRise: 3.4, updraftBoostRise: 4.2,
  conveyorSpeed: 1.8, bootsSpeedMultiplier: 1.15,
  startingLmd: 100, lmdPickupAmount: 150, roomDiscoveryLmd: 50, operatorBonusLmd: 150,
});
