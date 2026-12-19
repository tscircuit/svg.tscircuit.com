import { describe, expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { gzipSync, strToU8 } from "fflate"
import { bytesToBase64 } from "../lib/base64"
import { decodeCircuitJson } from "../lib/decodeCircuitJson"
import { decodeUrlHashToFsMap } from "../lib/fsMap"
import { parseFsMapParam } from "../lib/parseFsMapParam"
import { parsePcbViewBox } from "../lib/parsePcbViewBox"
import { parsePositiveInt } from "../lib/parsePositiveInt"

describe("decodeUrlHashToFsMap / parseFsMapParam", () => {
  test("rejects compressed non-fsMap JSON payloads instead of returning invalid objects or primitives", () => {
    for (const payload of ["123", "[1,2,3]", '{"index.tsx": 42}', "true"]) {
      const hash = bytesToBase64(gzipSync(strToU8(payload)))
      expect(decodeUrlHashToFsMap(hash)).toBeNull()
      expect(parseFsMapParam(hash)).toBeNull()
    }

    const validHash = bytesToBase64(
      gzipSync(
        strToU8(JSON.stringify({ "index.tsx": "export default () => null" })),
      ),
    )
    expect(decodeUrlHashToFsMap(validHash)).toEqual({
      "index.tsx": "export default () => null",
    })
  })
})

describe("parsePcbViewBox", () => {
  test("rejects null, empty strings, and booleans instead of coercing them to 0 or 1, and accepts JSON array strings", () => {
    expect(
      parsePcbViewBox({ minX: null, minY: "", maxX: 10, maxY: true }),
    ).toBeNull()
    expect(parsePcbViewBox([null, false, 10, 20])).toBeNull()
    expect(parsePcbViewBox(["", "0", "10", "10"])).toBeNull()

    expect(parsePcbViewBox("[0, -5, 10, 15]")).toEqual({
      minX: 0,
      minY: -5,
      maxX: 10,
      maxY: 15,
    })
  })
})

describe("decodeCircuitJson", () => {
  test("accepts raw JSON array strings and URL-safe or space-substituted base64", () => {
    const records: CircuitJson = [
      {
        type: "pcb_board",
        pcb_board_id: "b1",
        center: { x: 0, y: 0 },
        width: 10,
        height: 10,
        thickness: 1.6,
        num_layers: 2,
        material: "fr4",
      },
    ]
    const jsonString = JSON.stringify(records)

    expect(decodeCircuitJson(jsonString)).toEqual(records)

    const gzipped = gzipSync(strToU8(jsonString))
    const standardBase64 = bytesToBase64(gzipped)
    // Simulate URL-safe base64 without padding and URLSearchParams converting '+' to space.
    const urlSafeBase64 = standardBase64
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "")
    const spaceEncodedBase64 = standardBase64.replace(/\+/g, " ")

    expect(decodeCircuitJson(urlSafeBase64)).toEqual(records)
    expect(decodeCircuitJson(spaceEncodedBase64)).toEqual(records)
  })
})

describe("parsePositiveInt", () => {
  test("rejects trailing non-digit characters, decimals, and scientific notation strings", () => {
    expect(parsePositiveInt("10px")).toBeUndefined()
    expect(parsePositiveInt("100abc")).toBeUndefined()
    expect(parsePositiveInt("10.5")).toBeUndefined()
    expect(parsePositiveInt("1e3")).toBeUndefined()

    expect(parsePositiveInt("42")).toBe(42)
    expect(parsePositiveInt("  120  ")).toBe(120)
    expect(parsePositiveInt(64)).toBe(64)
  })
})
