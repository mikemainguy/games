/** Minimal client for Vrek's MCP endpoint: one stateless JSON-RPC tools/call per request. */

export const DEFAULT_VREK_URL = "http://localhost:7380/mcp";

export interface VrekNode {
  id: string;
  kind: string;
  title: string;
  body: string;
  status: string;
}

export interface RenderedBlock {
  block: { type: string; text?: string; id?: string };
  resolved: VrekNode | VrekNode[] | null;
}

export interface RenderedDoc {
  doc: { id: string; title: string; body: string };
  at_seq: number;
  blocks: RenderedBlock[];
}

export type CallTool = <T>(name: string, args: Record<string, unknown>) => Promise<T>;

/**
 * @param actor Who the writes are attributed to in Vrek's log, e.g. "new-game". Use one name per tool.
 */
export function createVrekClient(url = DEFAULT_VREK_URL, fetchFn: typeof fetch = fetch, actor = "vrek-snapshot"): CallTool {
  let nextId = 1;
  return async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "X-Vrek-Actor": actor,
          "X-Vrek-Actor-Kind": "agent",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
      });
    } catch (error) {
      throw new Error(`Vrek is not reachable at ${url}. Start it, or set VREK_URL.`, { cause: error });
    }
    if (!response.ok) throw new Error(`Vrek ${name} failed: HTTP ${response.status}`);
    const reply = (await response.json()) as {
      result?: { isError?: boolean; content?: { text: string }[]; structuredContent?: { result: T } };
      error?: { message: string };
    };
    if (reply.error) throw new Error(`Vrek ${name} failed: ${reply.error.message}`);
    if (reply.result?.isError) throw new Error(`Vrek ${name} failed: ${reply.result.content?.[0]?.text ?? "unknown error"}`);
    if (!reply.result?.structuredContent) throw new Error(`Vrek ${name} returned no structured result`);
    return reply.result.structuredContent.result;
  };
}
