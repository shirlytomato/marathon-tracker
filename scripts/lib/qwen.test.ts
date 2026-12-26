import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logUsage, qwenSearch, usage } from "./qwen";

type Payload = Record<string, unknown>;

/** 造一个 HTTP 200 响应；qwenSearch 只用到 ok / json / text */
function ok200(payload: Payload) {
  return { ok: true, status: 200, json: async () => payload, text: async () => "" };
}

const reply = (promptTokens: number | undefined, searchResults?: unknown[]): Payload => ({
  choices: [{ message: { content: "{}" } }],
  usage: {
    ...(promptTokens === undefined ? {} : { prompt_tokens: promptTokens }),
    completion_tokens: 20,
    total_tokens: (promptTokens ?? 0) + 20,
  },
  ...(searchResults ? { search_info: { search_results: searchResults } } : {}),
});

const resetUsage = () => Object.assign(usage, { requests: 0, calls: 0, rejected: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 });

const fetchMock = vi.fn();

beforeEach(() => {
  process.env.DASHSCOPE_API_KEY = "test-key";
  resetUsage();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("qwenSearch 失败口径（Issue #47）", () => {
  it("799 token 且无搜索元数据：拒采，报「无法确认联网搜索」而不是「网络失败」", async () => {
    fetchMock.mockResolvedValue(ok200(reply(799)));
    const msg = await qwenSearch("p").catch((e: Error) => e.message);
    expect(msg).toContain("无法确认联网搜索");
    expect(msg).toContain("799");
    expect(msg).not.toContain("网络失败");
    expect(fetchMock).toHaveBeenCalledTimes(2); // 重试一轮后仍拒采
  });

  it("800 token 恰好达标：采信，只请求一次", async () => {
    fetchMock.mockResolvedValue(ok200(reply(800)));
    expect(await qwenSearch("p")).toBe("{}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(usage).toMatchObject({ requests: 1, calls: 1, rejected: 0 });
  });

  it("usage 字段缺失：明确提示计量字段缺失，不再出现 undefined token", async () => {
    fetchMock.mockResolvedValue(ok200(reply(undefined)));
    const msg = await qwenSearch("p").catch((e: Error) => e.message);
    expect(msg).toContain("usage.prompt_tokens 缺失");
    expect(msg).not.toContain("undefined");
    expect(msg).not.toContain("网络失败");
  });

  it("拒采的请求也计进账单：服务端已返回的用量不能漏记", async () => {
    fetchMock.mockResolvedValue(ok200(reply(799)));
    await qwenSearch("p").catch(() => {});
    expect(usage).toMatchObject({ requests: 2, calls: 0, rejected: 2, promptTokens: 1598 });
  });

  it("有搜索元数据时以它为准：低 token 也采信", async () => {
    fetchMock.mockResolvedValue(ok200(reply(120, [{ url: "https://a.example.org" }])));
    expect(await qwenSearch("p")).toBe("{}");
    expect(usage).toMatchObject({ requests: 1, calls: 1, rejected: 0 });
  });

  it("有搜索元数据但结果条数为 0：仍然拒采", async () => {
    fetchMock.mockResolvedValue(ok200(reply(3200, [])));
    const msg = await qwenSearch("p").catch((e: Error) => e.message);
    expect(msg).toContain("结果条数为 0");
    expect(usage.rejected).toBe(2);
  });

  it("真实网络超时仍报「网络失败」，和采信失败分得开", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("fetch failed"), { cause: { code: "ETIMEDOUT" } }));
    const msg = await qwenSearch("p").catch((e: Error) => e.message);
    expect(msg).toContain("网络失败");
    expect(msg).toContain("ETIMEDOUT");
    expect(msg).not.toContain("无法确认联网搜索");
    expect(usage.requests).toBe(0); // 没有响应体，没有用量
  });

  it("401 密钥错误直接抛，不重试也不计入账单", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, text: async () => "invalid_api_key", json: async () => ({}) });
    await expect(qwenSearch("p")).rejects.toThrow(/401/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(usage.requests).toBe(0);
  });

  it("账单把请求数、采信数、拒采数分开打印", () => {
    Object.assign(usage, { requests: 3, calls: 1, rejected: 2, promptTokens: 4800, completionTokens: 60, totalTokens: 4860 });
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    logUsage("每日复查");
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("请求 3 次（采信 1｜拒采 2）"));
    spy.mockRestore();
  });
});
