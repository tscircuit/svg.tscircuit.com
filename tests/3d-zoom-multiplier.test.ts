import { expect, test } from "bun:test"
import looksSame from "looks-same"
import { handleRequest } from "../handle-request"
import { render3dPng } from "../lib/render3dPng"
import testCircuitJson from "./fixtures/test-circuit.json"

test("render3dPng scales camera distance by zoomMultiplier while keeping zoomMultiplier=1 compatible", async () => {
  const base = await render3dPng(testCircuitJson, {
    width: 256,
    height: 256,
    backgroundColor: "#ffffff",
  })
  const unit = await render3dPng(testCircuitJson, {
    width: 256,
    height: 256,
    backgroundColor: "#ffffff",
    zoomMultiplier: 1,
  })
  const zoomedIn = await render3dPng(testCircuitJson, {
    width: 256,
    height: 256,
    backgroundColor: "#ffffff",
    zoomMultiplier: 2,
  })
  const zoomedOut = await render3dPng(testCircuitJson, {
    width: 256,
    height: 256,
    backgroundColor: "#ffffff",
    zoomMultiplier: 0.5,
  })

  expect(Buffer.from(unit).equals(Buffer.from(base))).toBe(true)
  expect(Buffer.from(zoomedIn).equals(Buffer.from(base))).toBe(false)
  expect(Buffer.from(zoomedOut).equals(Buffer.from(base))).toBe(false)

  const zoomDiff = await looksSame(Buffer.from(base), Buffer.from(zoomedIn), {
    strict: false,
    tolerance: 5,
  })
  expect(zoomDiff.equal).toBe(false)
}, 30000)

test("3d svg and 3d png endpoints apply zoom_multiplier query and body parameters", async () => {
  const makePost = (query: string, body: Record<string, unknown>) =>
    handleRequest(
      new Request(`http://localhost/?${query}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    )

  const svgDefaultRes = await makePost("svg_type=3d", {
    circuit_json: testCircuitJson,
  })
  const svgUnitRes = await makePost("svg_type=3d", {
    circuit_json: testCircuitJson,
    zoom_multiplier: 1,
  })
  const svgZoomedRes = await makePost("svg_type=3d", {
    circuit_json: testCircuitJson,
    zoom_multiplier: 2,
  })

  expect(svgDefaultRes.status).toBe(200)
  expect(svgUnitRes.status).toBe(200)
  expect(svgZoomedRes.status).toBe(200)

  const svgDefault = await svgDefaultRes.text()
  const svgUnit = await svgUnitRes.text()
  const svgZoomed = await svgZoomedRes.text()

  expect(svgUnit).toBe(svgDefault)
  expect(svgZoomed).not.toBe(svgDefault)

  const pngDefaultRes = await makePost("svg_type=3d&format=png", {
    circuit_json: testCircuitJson,
  })
  const pngZoomedRes = await makePost(
    "svg_type=3d&format=png&zoom_multiplier=2",
    {
      circuit_json: testCircuitJson,
    },
  )

  expect(pngDefaultRes.status).toBe(200)
  expect(pngZoomedRes.status).toBe(200)

  const pngDefault = Buffer.from(await pngDefaultRes.arrayBuffer())
  const pngZoomed = Buffer.from(await pngZoomedRes.arrayBuffer())
  expect(pngZoomed.equals(pngDefault)).toBe(false)
}, 30000)
