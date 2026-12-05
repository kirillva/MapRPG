import { NullEngine } from "@babylonjs/core/Engines/nullEngine";

/**
 * NullEngine с явным размером вьюпорта для тестов.
 * В NullEngineOptions обязательны все поля, поэтому дефолты заданы здесь.
 */
export function createTestEngine(renderWidth = 800, renderHeight = 400): NullEngine {
  return new NullEngine({
    renderWidth,
    renderHeight,
    textureSize: 512,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  });
}