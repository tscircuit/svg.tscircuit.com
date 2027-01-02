import { describe, expect, test } from "bun:test"
import { getRequestContext } from "../lib/getRequestContext"
import { handleRequest } from "../shared/handle-request"

describe("POST background_color query parameter preservation", () => {
  test("preserves background_color query param on POST when omitted from body", async () => {
    const req = new Request(
      "https://svg.tscircuit.com/?svg_type=3d&format=png&background_color=%23112233",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ circuit_json: [] }),
      },
    )

    const ctx = await getRequestContext(req)
    expect(ctx).not.toBeInstanceOf(Response)
    if (!(ctx instanceof Response)) {
      expect(ctx.backgroundColor).toBe("#112233")
    }
  })

  test("allows POST body background_color to override query param", async () => {
    const req = new Request(
      "https://svg.tscircuit.com/?svg_type=3d&format=png&background_color=%23112233",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          circuit_json: [],
          background_color: "#445566",
        }),
      },
    )

    const ctx = await getRequestContext(req)
    expect(ctx).not.toBeInstanceOf(Response)
    if (!(ctx instanceof Response)) {
      expect(ctx.backgroundColor).toBe("#445566")
    }
  })

  test("forwards query background_color through handleRequest on POST", async () => {
    const req = new Request(
      "https://svg.tscircuit.com/?svg_type=3d&format=png&background_color=%23ff0000&debug=1",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ circuit_json: [] }),
      },
    )

    const res = await handleRequest(req)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain("#ff0000")
  })
})
