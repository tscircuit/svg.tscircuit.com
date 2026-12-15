import { expect, test } from "bun:test"
import { convertCircuitJsonToGltf } from "circuit-json-to-gltf"
import { Board, Circuit, Resistor } from "tscircuit"
import { getAssemblyCamera } from "../lib/getAssemblyCamera"

test("getAssemblyCamera preserves preset fov and scales distance for orthographic presets", async () => {
  const circuit = new Circuit()
  const board = new Board({ width: "20mm", height: "12mm" })
  board.add(new Resistor({ name: "R1", resistance: "1k", footprint: "0402" }))
  circuit.add(board)
  await circuit.renderUntilSettled()

  const glbBuffer = await convertCircuitJsonToGltf(circuit.getCircuitJson(), {
    format: "glb",
  })
  if (!(glbBuffer instanceof ArrayBuffer)) {
    throw new Error("Expected binary GLB ArrayBuffer")
  }
  const glb = new Uint8Array(glbBuffer)

  const perspectiveTop = getAssemblyCamera(glb, 4 / 3, "top-down")
  const orthoTop = getAssemblyCamera(glb, 4 / 3, "top-down-ortho")

  expect(perspectiveTop.fov).toBe(40)
  expect(orthoTop.fov).toBe(3)

  const perspectiveHeight = perspectiveTop.camPos[1] - perspectiveTop.lookAt[1]
  const orthoHeight = orthoTop.camPos[1] - orthoTop.lookAt[1]
  expect(orthoHeight).toBeGreaterThan(perspectiveHeight * 12)
})
