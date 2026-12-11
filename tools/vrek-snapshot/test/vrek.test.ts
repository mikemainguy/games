import { describe, expect, it, vi } from "vitest";
import { createVrekClient } from "../src/vrek.ts";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("createVrekClient", () => {
  it("sends a JSON-RPC tools/call as the vrek-snapshot actor and returns the structured result", async () => {
    const fetchFn = vi.fn(async () => reply({ result: { structuredContent: { result: { ok: 1 } } } }));
    const call = createVrekClient("http://vrek.test/mcp", fetchFn as unknown as typeof fetch);
    await expect(call("vrek_list", { kind: "doc" })).resolves.toEqual({ ok: 1 });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://vrek.test/mcp");
    expect((init.headers as Record<string, string>)["X-Vrek-Actor"]).toBe("vrek-snapshot");
    expect(JSON.parse(String(init.body))).toMatchObject({ method: "tools/call", params: { name: "vrek_list", arguments: { kind: "doc" } } });
  });

  it("attributes writes to the given actor", async () => {
    const fetchFn = vi.fn(async () => reply({ result: { structuredContent: { result: {} } } }));
    await createVrekClient("http://vrek.test/mcp", fetchFn as unknown as typeof fetch, "new-game")("x", {});
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Vrek-Actor"]).toBe("new-game");
  });

  it.each([
    ["an HTTP error", reply({}, 500), /HTTP 500/],
    ["a JSON-RPC error", reply({ error: { message: "bad" } }), /failed: bad/],
    ["a tool error", reply({ result: { isError: true, content: [{ text: "no such doc" }] } }), /no such doc/],
    ["a tool error without text", reply({ result: { isError: true } }), /unknown error/],
    ["no structured result", reply({ result: { content: [] } }), /no structured result/],
  ])("throws on %s", async (_name, response, message) => {
    const call = createVrekClient("http://vrek.test/mcp", (async () => response) as unknown as typeof fetch);
    await expect(call("x", {})).rejects.toThrow(message);
  });

  it("says how to fix it when Vrek is not running", async () => {
    const call = createVrekClient("http://vrek.test/mcp", (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch);
    await expect(call("x", {})).rejects.toThrow(/not reachable at http:\/\/vrek.test\/mcp/);
  });
});
