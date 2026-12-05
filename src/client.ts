/**
 * Hindsight HTTP 客户端。
 *
 * 只负责请求与响应形状：URL 拼接、Bearer 头、超时、把服务端的 `detail` 变成错误信息。
 * 什么时候记、记什么、要不要自动记，都是 World 的策略，不在这里。
 *
 * 版本基线是 Hindsight API 1.1。0.x 服务端的 `authorization` 查询参数在这里一律用请求头，
 * 两种版本都接受。
 */

/** 服务端返回非 2xx，或请求根本没能完成。`status` 为 0 表示网络层失败或超时。 */
export class HindsightError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HindsightError';
    this.status = status;
  }
}

export interface HindsightClientOptions {
  /** 形如 `http://localhost:8888`；末尾的斜杠由客户端去掉。 */
  baseUrl: string;
  /** 每次请求现读，密钥在部署 .env 里轮换后不必重启。空串表示不带 Authorization 头。 */
  token: () => string;
  timeoutMs: number;
  /** 测试注入用。 */
  fetch?: typeof fetch;
}

export interface HindsightHealth {
  status: string;
  database?: string;
}

export interface HindsightVersion {
  api_version: string;
  features?: Record<string, boolean>;
}

export interface HindsightBank {
  bank_id: string;
  name?: string | null;
  mission?: string | null;
  fact_count?: number;
  last_write_at?: string | null;
  last_document_at?: string | null;
}

export interface HindsightBankStats {
  bank_id: string;
  total_nodes: number;
  total_documents: number;
  total_observations?: number;
  pending_operations: number;
  failed_operations: number;
  last_memory_write_at?: string | null;
}

/** 内容块：文本与图片按调用方写的顺序排，图片就落在它出现的位置。 */
export type HindsightContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };

/** 一条待写入的记忆。`metadata` 的值必须是字符串，服务端拒绝了布尔与数字。 */
export interface HindsightRetainItem {
  /** 纯文本，或文本与图片块的有序数组。带图片要求服务端的抽取模型能看图。 */
  content: string | HindsightContentBlock[];
  context?: string;
  timestamp?: string;
  tags?: string[];
  metadata?: Record<string, string>;
  document_id?: string;
}

export interface HindsightRetainResult {
  success: boolean;
  bank_id: string;
  items_count: number;
  async: boolean;
  operation_id?: string | null;
}

export interface HindsightRecallHit {
  id: string;
  text: string;
  type?: string | null;
  context?: string | null;
  mentioned_at?: string | null;
  occurred_start?: string | null;
  occurred_end?: string | null;
  tags?: string[] | null;
  document_id?: string | null;
  scores?: { final?: number; semantic?: number | null; keyword?: number | null } | null;
  /** 这条记忆带回来的附件；图片在服务端存着，这里只有引用。 */
  attachments?: Array<{ id: string; kind?: string; media_type?: string; byte_size?: number; url?: string }> | null;
}

export interface HindsightRecallOptions {
  maxTokens?: number;
  tags?: string[];
  tagsMatch?: 'all' | 'any' | 'exact' | 'none';
  types?: string[];
  preferObservations?: boolean;
}

export interface HindsightReflectResult {
  text: string;
  /** 被引用的原始事实，用于判断这段回答有几分依据。 */
  facts: Array<{ id?: string | null; text: string; type?: string | null; mentioned_at?: string | null }>;
}

export interface HindsightKnowledgeNode {
  id: string;
  kind: 'folder' | 'page';
  name: string;
  description?: string | null;
  tags?: string[];
  timestamp?: string | null;
  is_stale?: boolean | null;
  /** 文件夹的子树。服务端按嵌套返回，页面的子节点在父节点里。 */
  children?: HindsightKnowledgeNode[];
}

export interface HindsightPageHit {
  id: string;
  name: string;
  snippet: string;
  score: number;
  updated_at?: string | null;
}

export interface HindsightMemoryRow {
  id: string;
  text: string;
  fact_type?: string | null;
  context?: string | null;
  date?: string | null;
  mentioned_at?: string | null;
  tags?: string[] | null;
  state?: string | null;
}

export class HindsightClient {
  private readonly baseUrl: string;
  private readonly token: () => string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: HindsightClientOptions) {
    this.baseUrl = opts.baseUrl.trim().replace(/\/+$/, '');
    this.token = opts.token;
    this.timeoutMs = opts.timeoutMs;
    this.fetchImpl = opts.fetch ?? globalThis.fetch;
  }

  /** 请求所用的根地址，面板用来显示「连的是哪个」。 */
  get root(): string {
    return this.baseUrl;
  }

  health(): Promise<HindsightHealth> {
    return this.request<HindsightHealth>('GET', '/health');
  }

  version(): Promise<HindsightVersion> {
    return this.request<HindsightVersion>('GET', '/version');
  }

  async banks(limit = 50): Promise<HindsightBank[]> {
    const body = await this.request<{ banks: HindsightBank[] }>('GET', `/v1/default/banks?limit=${limit}`);
    return body.banks ?? [];
  }

  stats(bank: string): Promise<HindsightBankStats> {
    return this.request<HindsightBankStats>('GET', `/v1/default/banks/${encodeURIComponent(bank)}/stats`);
  }

  retain(bank: string, items: HindsightRetainItem[], opts: { async?: boolean } = {}): Promise<HindsightRetainResult> {
    return this.request<HindsightRetainResult>('POST', `/v1/default/banks/${encodeURIComponent(bank)}/memories`, {
      async: opts.async ?? false,
      items,
    });
  }

  async recall(bank: string, query: string, opts: HindsightRecallOptions = {}): Promise<HindsightRecallHit[]> {
    const body = await this.request<{ results: HindsightRecallHit[] }>(
      'POST',
      `/v1/default/banks/${encodeURIComponent(bank)}/memories/recall`,
      {
        query,
        max_tokens: opts.maxTokens ?? 1200,
        tags: opts.tags ?? [],
        tags_match: opts.tagsMatch ?? 'all',
        ...(opts.types?.length ? { types: opts.types } : {}),
        ...(opts.preferObservations !== undefined ? { prefer_observations: opts.preferObservations } : {}),
      },
    );
    return body.results ?? [];
  }

  /** 让服务端把相关记忆综合成一段回答。比 recall 慢得多（一轮内部多轮检索加一次生成）。 */
  async reflect(
    bank: string,
    query: string,
    opts: { context?: string; maxTokens?: number; timeoutMs?: number } = {},
  ): Promise<HindsightReflectResult> {
    const body = await this.request<{
      text: string;
      based_on?: { memories?: Array<{ id?: string | null; text: string; type?: string | null; mentioned_at?: string | null }> } | null;
    }>(
      'POST',
      `/v1/default/banks/${encodeURIComponent(bank)}/reflect`,
      {
        query,
        context: opts.context ?? null,
        max_tokens: opts.maxTokens ?? 1200,
      },
      opts.timeoutMs,
    );
    return { text: body.text ?? '', facts: body.based_on?.memories ?? [] };
  }

  async knowledgeTree(bank: string): Promise<HindsightKnowledgeNode[]> {
    const body = await this.request<{ roots: HindsightKnowledgeNode[] }>(
      'GET',
      `/v1/default/banks/${encodeURIComponent(bank)}/knowledge-base/tree`,
    );
    return body.roots ?? [];
  }

  async searchPages(bank: string, query: string, limit = 8): Promise<HindsightPageHit[]> {
    const q = encodeURIComponent(query);
    const body = await this.request<{ results: HindsightPageHit[] }>(
      'GET',
      `/v1/default/banks/${encodeURIComponent(bank)}/knowledge-base/search?q=${q}&limit=${limit}`,
    );
    return body.results ?? [];
  }

  async recentMemories(bank: string, limit = 20): Promise<HindsightMemoryRow[]> {
    const body = await this.request<{ items: HindsightMemoryRow[] }>(
      'GET',
      `/v1/default/banks/${encodeURIComponent(bank)}/memories/list?limit=${limit}`,
    );
    return body.items ?? [];
  }

  private async request<T>(method: string, path: string, body?: unknown, timeoutMs?: number): Promise<T> {
    if (!this.baseUrl) throw new HindsightError('Hindsight 服务地址还没配置（worlds.hindsight.baseUrl）', 0);

    const headers: Record<string, string> = { accept: 'application/json' };
    const token = this.token().trim();
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = 'application/json';

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs ?? this.timeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new HindsightError(
        timedOut ? `${this.baseUrl} 在 ${(timeoutMs ?? this.timeoutMs) / 1000} 秒内没有回应` : `${this.baseUrl} 连不上：${reason}`,
        0,
      );
    }

    const raw = await res.text();
    let parsed: unknown = null;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      throw new HindsightError(`${res.status} ${detailOf(parsed) ?? raw.slice(0, 300)}`, res.status);
    }
    if (parsed === null) {
      throw new HindsightError(`${res.status} 的回应不是 JSON`, res.status);
    }
    return parsed as T;
  }
}

/** 服务端的 `detail` 是字符串，校验失败时是对象数组。 */
function detailOf(parsed: unknown): string | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const detail = (parsed as { detail?: unknown }).detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const e = entry as { loc?: unknown[]; msg?: unknown };
        const where = Array.isArray(e.loc) ? e.loc.join('.') : '';
        return typeof e.msg === 'string' ? `${where}: ${e.msg}` : null;
      })
      .filter((part): part is string => !!part);
    if (parts.length) return parts.join('; ');
  }
  return null;
}
