// scripts/lib/qwen.ts —— 阿里云百炼（DashScope）千问 API 客户端（OpenAI 兼容端点 + 联网搜索）
// 端点必须匹配"这个脚本跑在哪台机器上"，选错了两种病长得完全不一样：
//   本机 Mac（境内网络）      → 本行这个 Token Plan 专属端点 + 套餐发的 sk-sp- 密钥 ← 当前用法
//   GitHub Actions（境外 runner）→ 通用端点 https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions
//                                 + sk- 通用密钥（百炼后付费或免费额度）
// 专属端点挂在阿里云北京 NLB、没有跨境加速，境外 runner 连它一律 TCP 超时（2026-10-05 实测
// 35 场全部 fetch failed / ETIMEDOUT、成功 0），所以每日更新才搬回本机跑；反过来通用端点只认
// sk- 密钥，拿 sk-sp- 去调是 401 invalid_api_key。海外同名主机（token-plan.us-east-1 /
// ap-southeast-1 等）虽然境外可达，但属阿里云国际站账号体系，国内站这把 key 调它同样 401。
// 一句话：401 换密钥能治，ETIMEDOUT 换密钥治不了，只能换运行位置或换端点。
const ENDPOINT = "https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions";

// 模型选型以“够快 + 联网搜索准确”为准，不是越强越好：
//   qwen3.8-flash 实测 41 秒/场，regStart/regEnd/raceDate 三项全对 ← 当前选用
//   qwen3.8-max   实测 201 秒/场（推理模型），全量跑会超 GitHub Actions 的 6 小时上限，禁用
//   qwen3.7-plus  通用端点上可用（实测 23 秒/场），但单场更贵，暂无必要
// 免费额度按模型各自独立（通用端点/个人版实测）：某个模型报 403 AllocationQuota.FreeTierOnly
// 只说明“那一个”用完了，换一个模型即可（实测同一次探测里 qwen-plus 已耗尽，
// qwen3.8-flash 仍可用），不必改整体配置。Token Plan 走 Credits 计量，不受这条约束。
const MODEL = "qwen3.8-flash";

// 联网搜索单次实测 4~60 秒（取决于检索深度）。原来给 120 秒：检索发散的场次会稳定撞满上限、
// 重试第二次仍超时，同一场连着一个多月每轮都判失败（东方半程马拉松、佛山市环两江稻田马拉松
// 各累计 ✗ 十余次，updatedAt 一直停在 09-09）。提到 180 秒是按最省的治标改法放宽余量，
// **但尚无证据说明这两场能在 180 秒内返回**——真实疗效要看下一轮复查：若仍 ✗ 就说明病根不在
// 时限（环两江那条更可能是名省矛盾污染检索条件），别再往上调，去改提示词或数据。
// 代价：慢场次多占时间，整轮时长增加数分钟。
const TIMEOUT_MS = 180000;

// 配置类错误（密钥失效、模型名不存在）：重试没有意义，立刻抛出让任务变红
class FatalApiError extends Error {}

// HTTP 200 回来了，但"这一次到底联网搜没搜"无法确认 —— 和连不上网是两种病。
// 原先它只是个普通 Error，被下面的 catch 统一贴上"网络失败"，于是排查方向一路偏到
// 换密钥、查网络上（Issue #47）。日志口径：连接问题看 `网络失败`，采信问题看 `无法确认联网搜索`。
class UnverifiedResponseError extends Error {}

// 兜底阈值：强制搜索生效时检索内容会灌进上下文（实测 3200~3600），没搜索时只剩提示词本身（实测 90）。
// 只在响应里拿不到可核验的搜索元数据时才用它当证据——单看总量，短响应有误拒风险，
// 长提示词也可能在没搜索的情况下通过（Issue #47）。
const MIN_PROMPT_TOKENS = 800;

// token 用量累计：联网搜索会把检索结果塞进上下文，输入 token 是成本大头（实测占 75% 以上），
// 不计量就看不见——2026-09 之前跑了两个月都不知道每场花多少
// requests=服务端回过 HTTP 200 的全部请求，calls=其中真正采信的次数。
// 拒采的那几次钱一样花了，只记 calls 会把成本算漏（Issue #47 第 3 条）。
export const usage = {
  requests: 0,
  calls: 0,
  rejected: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
};

/** cause 里的真实原因必须带出来：只打 e.message 的话日志里只有"fetch failed"，无法定位 */
function causeSuffix(e: Error & { cause?: { code?: string; errno?: number; message?: string } }): string {
  const c = e.cause;
  if (!c) return "";
  const parts = [c.code, c.message].filter(Boolean);
  if (c.errno !== undefined) parts.push(`errno=${c.errno}`);
  return parts.length ? `（cause: ${parts.join(" / ")}）` : "";
}

/** 请求体里开了 enable_source，服务端会回搜索元数据；拿得到就用它当硬证据，比猜 token 数准 */
function searchResultCount(data: Record<string, unknown>): number | null {
  const list = (data.search_info as { search_results?: unknown } | undefined)?.search_results;
  return Array.isArray(list) ? list.length : null;
}

export async function qwenSearch(prompt: string): Promise<string> {
  const key = process.env.DASHSCOPE_API_KEY;
  if (!key) throw new Error("缺少 DASHSCOPE_API_KEY 环境变量");
  const body = JSON.stringify({
    model: MODEL,
    enable_search: true,
    // forced_search 是保险，不是当前必需：Token Plan 端点上实测只给 enable_search 也会搜
    // （输入 3574）；但通用端点上同样的请求体只给 enable_search 时模型会自行判定
    // “这一题不用搜”，输入停在 90 token，然后拿旧知识把赛期答成“按往年推算”——
    // 不报错不告警，是最坏的一种静默失败。显式强制后两个端点都不留这条静默路径。
    search_options: { forced_search: true, enable_source: true },
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  });

  let lastError = "";
  // 网络层瞬时故障重试一次：实测 2026-09-16 出现过 fetch failed，紧接着同样两次调用就正常了，
  // 不重试的话一次抖动就会让整场赛事漏更新（巡检里更会让整个任务变红）
  for (let attempt = 1; attempt <= 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body,
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const text = (await res.text()).slice(0, 200);
        if (res.status !== 429 && res.status < 500) throw new FatalApiError(`千问 API ${res.status}: ${text}`);
        lastError = `千问 API ${res.status}: ${text}`; // 429/5xx 属临时故障，可重试
      } else {
        const data = await res.json() as Record<string, unknown>;
        const u = ((data.usage ?? {}) as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number });
        // 服务端已计费，先入账再判采信：拒采和重试的那几次同样花 token
        usage.requests++;
        usage.promptTokens += u.prompt_tokens ?? 0;
        usage.completionTokens += u.completion_tokens ?? 0;
        usage.totalTokens += u.total_tokens ?? 0;

        const refuse = (why: string): never => {
          usage.rejected++;
          throw new UnverifiedResponseError(`无法确认联网搜索（${why}），拒绝采信`);
        };
        const found = searchResultCount(data);
        if (found !== null) {
          if (found === 0) refuse("搜索元数据结果条数为 0");
        } else if (u.prompt_tokens === undefined || u.prompt_tokens === null) {
          refuse("计量字段 usage.prompt_tokens 缺失，且响应无搜索元数据");
        } else if (u.prompt_tokens < MIN_PROMPT_TOKENS) {
          refuse(`输入仅 ${u.prompt_tokens} token，低于阈值 ${MIN_PROMPT_TOKENS}，且响应无搜索元数据`);
        }
        // 非字符串（多模态数组等）一律归一成空串走拒采，报错口径与"缺字段"保持一致
        const raw = (data.choices as { message?: { content?: unknown } }[] | undefined)?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw : "";
        if (!content) refuse("响应缺少 choices[0].message.content");
        usage.calls++;
        return content;
      }
    } catch (e) {
      if (e instanceof FatalApiError) throw e;
      if (e instanceof UnverifiedResponseError) {
        lastError = `千问 API ${e.message}`; // 不加"网络失败"前缀：这不是连接问题
      } else {
        const err = e as Error & { cause?: { code?: string; errno?: number; message?: string } };
        lastError = `千问 API 网络失败: ${err.message}${causeSuffix(err)}`;
      }
    } finally {
      clearTimeout(timer);
    }
    if (attempt === 1) console.log(`  ⚠ ${lastError}，重试一次`);
  }
  throw new Error(lastError || "千问 API 未知错误");
}

/** 打印本次运行的 token 账单：每次跑完都打，成本可见才谈得上控制。均值按请求数算，不按采信数 */
export function logUsage(label: string): void {
  const avg = usage.requests ? Math.round(usage.totalTokens / usage.requests) : 0;
  const avgIn = usage.requests ? Math.round(usage.promptTokens / usage.requests) : 0;
  console.log(
    `【token 账单】${label}：请求 ${usage.requests} 次（采信 ${usage.calls}｜拒采 ${usage.rejected}）｜` +
    `输入 ${usage.promptTokens}（均值 ${avgIn}）｜输出 ${usage.completionTokens}｜合计 ${usage.totalTokens}（单次均值 ${avg}）｜模型 ${MODEL}`,
  );
}
