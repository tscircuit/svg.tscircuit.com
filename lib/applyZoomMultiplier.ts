export function applyZoomMultiplier<
  T extends {
    camPos?: readonly [number, number, number] | number[]
    lookAt?: readonly [number, number, number] | number[]
  },
>(camera: T, zoomMultiplier?: number): T {
  if (
    !zoomMultiplier ||
    !Number.isFinite(zoomMultiplier) ||
    zoomMultiplier <= 0 ||
    zoomMultiplier === 1 ||
    !camera.camPos ||
    !camera.lookAt
  ) {
    return camera
  }
  return {
    ...camera,
    camPos: [
      camera.lookAt[0]! +
        (camera.camPos[0]! - camera.lookAt[0]!) / zoomMultiplier,
      camera.lookAt[1]! +
        (camera.camPos[1]! - camera.lookAt[1]!) / zoomMultiplier,
      camera.lookAt[2]! +
        (camera.camPos[2]! - camera.lookAt[2]!) / zoomMultiplier,
    ] as [number, number, number],
  }
}
