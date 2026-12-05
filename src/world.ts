/**
 * Hindsight World：把 Coo 的长期记忆放在一台自建服务上。
 *
 * 两条写入路径：
 * - 模型自己调 `hindsight_remember`，决定记什么、怎么措辞。这是默认路径。
 * - 打开 `worlds.hindsight.autoRemember` 后，每轮结束再把这一轮的事件正文与自己的回复整段写入，
 *   那只是留档，不代替判断。
 *
 * 读取通过 `hindsight_recall`（按意思找事实）、`hindsight_reflect`（让服务端综合成一段回答）
 * 与 `hindsight_pages`（服务端整理出的知识页面）。所有请求都在这一进程里发出，服务地址与
 * 超时现读配置，密钥每次请求现读部署 `.env`。
 */
import { fileURLToPath } from 'node:url';
import type { EventEnvelope, OutputTap, ToolDef, World, WorldHost, WorldWebUiDecl } from 'cortico/core/types.ts';
import type { StreamEvent } from 'cortico/protocol/open-responses/index.ts';
import { nowIso } from 'cortico/core/util.ts';
import type { Language } from 'cortico/core/language.ts';
import {
  HINDSIGHT_SECRET,
  hindsightConfigGroup,
  parseClock,
  parseTags,
  REMINDER_TYPES,
  type HindsightConfigSection,
} from './config.ts';
import {
  HindsightClient,
  HindsightError,
  type HindsightBankStats,
  type HindsightContentBlock,
  type HindsightKnowledgeNode,
  type HindsightPageHit,
  type HindsightRecallHit,
} from './client.ts';
import { buildTranscript, type TranscriptImage } from './memory.ts';
import { MODEL_TEXT, stamp } from './model-text.ts';
import { text } from './strings.ts';

const ENV_PROMPT_FILE = fileURLToPath(new URL('./ENV_PROMPT.md', import.meta.url));

const PANEL_CONNECTION = 'connection';
const PANEL_UPLOAD = 'upload';
const PANEL_MEMORIES = 'memories';
const PANEL_PAGES = 'pages';

/** 服务端回答一页知识页面的上限；页面是概览，不需要全量。 */
const PAGE_TREE_LIMIT = 60;

export interface HindsightWorldOptions {
  /** `worlds.hindsight` 的活引用，每次读取都取当前值。 */
  cfg: HindsightConfigSection;
  timezone: string;
  /** 现读部署 .env / 进程环境里的密钥。 */
  secret: (name: string) => string;
  /** 面板保存密钥时写入部署 .env。 */
  storeSecret: (name: string, value: string) => void;
  /** 测试注入用；生产路径用全局 fetch。 */
  fetch?: typeof fetch;
}

interface Reachability {
  reachable: boolean;
  apiVersion: string;
  detail: string;
  checkedAt: number;
}

export const HINDSIGHT_TOOL_DECLS: ReadonlyArray<Omit<ToolDef, 'handler'>> = [
  {
    name: 'hindsight_remember',
    description:
      'Store something worth keeping for months in long-term memory: who the owner is and what they like, dislike or '
      + 'care about, the people, pets and projects around them, things that happened between you, anything they ask you '
      + 'to remember. Write one call per thing. The server extracts facts from the text, so use complete sentences and '
      + 'name the people involved instead of pronouns. Skip what only matters for the next few minutes. Returns how '
      + 'much was stored.',
    tags: ['write'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        text: {
          type: 'string',
          minLength: 1,
          maxLength: 4000,
          description: 'What to remember, in complete sentences.',
        },
        context: {
          type: 'string',
          maxLength: 400,
          description: 'Where this came from or why it matters, e.g. "said while debugging the router".',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Extra tags for filtering later. Comma-separated string is also accepted.',
        },
        happened_at: {
          type: 'string',
          description: 'ISO 8601 time the remembered thing happened, when it is not now.',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'hindsight_recall',
    description:
      'Search long-term memory for what is stored about a topic. Returns the stored facts with when they were '
      + 'mentioned and the context they came from. Call it when the owner refers to something you should know, or '
      + 'before answering a question about the past. One focused query is usually enough; the result is what memory '
      + 'says, not an answer, so draw the conclusion yourself.',
    tags: ['read'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          minLength: 1,
          maxLength: 400,
          description: 'What to look for, in ordinary words, e.g. "主人的作息" or "what the owner does for work".',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'How many results to show. Default 6.',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Only return memories carrying these tags.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'hindsight_reflect',
    description:
      'Ask the memory server to synthesize an answer from everything it holds about a topic. Slower than '
      + 'hindsight_recall: it runs several searches server-side and writes a paragraph. Use it for "what do you know '
      + 'about X" questions and for anything spanning many memories, not for a single fact lookup.',
    tags: ['read'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          minLength: 1,
          maxLength: 400,
          description: 'The question to answer from memory.',
        },
        context: {
          type: 'string',
          maxLength: 400,
          description: 'What you are trying to do, so the answer can be aimed at it.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'hindsight_pages',
    description:
      'List the knowledge pages this memory bank maintains, or search them by meaning. Pages are summaries the '
      + 'server synthesizes over time; use them for an overview of a subject. For an exact fact, use '
      + 'hindsight_recall instead. Read-only.',
    tags: ['read'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          maxLength: 400,
          description: 'Words to search the pages for. Omit to list the page tree.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'How many hits when searching. Default 8.',
        },
      },
    },
  },
  {
    name: 'hindsight_status',
    description:
      'Report which Hindsight server this process talks to, whether it is reachable, and how much memory it holds. '
      + 'Read-only; do not poll it.',
    tags: ['read'],
    parameters: { type: 'object', additionalProperties: false, properties: {} },
  },
];

export class HindsightWorld implements World {
  readonly id = 'hindsight';

  private host: WorldHost | null = null;
  private client: HindsightClient | null = null;
  private clientKey = '';
  private reachability: Reachability | null = null;
  /** 健康检查定时器。 */
  private timer: NodeJS.Timeout | null = null;
  /** 上传计划的评估定时器。 */
  private scheduler: NodeJS.Timeout | null = null;
  /** 本轮助手输出的正文，`onTurnEnded` 收进 `replies`。 */
  private turnReply = '';
  /** 上次上传之后 Coo 说过的话，按时刻排队，与事件按时间合并。 */
  private replies: Array<{ ts: string; text: string }> = [];
  /** 上次上传读到的事件游标。 */
  private cursor = 0;
  /** 上传串行执行，后一次排在前一次之后。 */
  private queue: Promise<void> = Promise.resolve();
  /** 下一次按间隔上传的时刻。 */
  private nextIntervalAt: number | null = null;
  /** 下一次按时刻上传的时刻。 */
  private nextDailyAt: number | null = null;
  /** 上两次调度用的配置，配置变了就重排。 */
  private intervalMinutesInUse = 0;
  private scheduleAtInUse = '';
  /** 最近一次上传的结果，面板与状态灯用。 */
  private lastUpload: { at: number; ok: boolean; detail: string } | null = null;

  constructor(private readonly opts: HindsightWorldOptions) {}

  // ── 契约 ────────────────────────────────────────────────────────────

  envPromptVars(): Record<string, string> {
    const cfg = this.opts.cfg;
    return {
      'hindsight.endpoint': cfg.baseUrl.trim() || '(not configured)',
      'hindsight.bank': cfg.bankId.trim() || '(not configured)',
      'hindsight.state': this.stateLine(),
      'hindsight.uploadPlan': this.uploadPlanLine(),
    };
  }

  tools(): ToolDef[] {
    return [
      this.rememberTool(),
      this.recallTool(),
      this.reflectTool(),
      this.pagesTool(),
      this.statusTool(),
    ];
  }

  webUi(language: Language = 'zh'): WorldWebUiDecl {
    const t = text(language);
    const cfg = this.opts.cfg;
    return {
      label: t.moduleLabel,
      lamps: [
        {
          label: t.lampService,
          state: this.reachability === null ? 'loading' : this.reachability.reachable ? 'online' : 'error',
          hint: this.stateLine(),
        },
        {
          label: t.lampAutoRemember,
          state: cfg.uploadScheduleEnabled || cfg.uploadIntervalEnabled ? 'online' : 'offline',
          hint: this.uploadPlanLine(),
        },
      ],
      badges: [
        { label: t.bank, value: cfg.bankId.trim() || '—', tone: 'plain' },
      ],
      panels: [
        { id: PANEL_CONNECTION, title: t.panelConnectionTitle, description: t.panelConnectionDescription },
        { id: PANEL_UPLOAD, title: t.panelUploadTitle, description: t.panelUploadDescription },
        { id: PANEL_MEMORIES, title: t.panelMemoriesTitle, description: t.panelMemoriesDescription },
        { id: PANEL_PAGES, title: t.panelPagesTitle, description: t.panelPagesDescription },
      ],
      invoke: (panel, method, args) => this.invoke(panel, method, args),
      config: [hindsightConfigGroup(language)],
      promptDocs: [
        {
          key: 'worlds.hindsight.envPrompt',
          title: t.promptDocTitle,
          description: t.promptDocDescription,
          path: ENV_PROMPT_FILE,
          role: 'envPrompt',
          vars: [
            { name: 'hindsight.endpoint', description: '配置里的服务地址。' },
            { name: 'hindsight.bank', description: '写入与检索使用的 bank 名。' },
            { name: 'hindsight.state', description: '此刻能否连上服务。' },
            { name: 'hindsight.uploadPlan', description: '此刻的整理计划。', multiline: true },
          ],
        },
      ],
    };
  }

  async start(host: WorldHost): Promise<void> {
    this.host = host;
    // 从此刻起的事件才算「之后要整理的对话」；之前的历史由模型自己查。
    this.cursor = host.store.latestCursor();
    this.turnReply = '';
    this.replies = [];
    await this.probe();
    this.scheduleProbe();
    this.scheduleUploads();
  }

  async stop(): Promise<void> {
    for (const handle of [this.timer, this.scheduler]) {
      if (handle) clearInterval(handle);
    }
    this.timer = null;
    this.scheduler = null;
    // 等已经在路上的写入落定，避免关进程时丢一段对话。
    await this.queue.catch(() => undefined);
    this.host = null;
  }

  /** 收集本轮助手输出的正文，`onTurnEnded` 里与事件一起写入。 */
  outputTap(): OutputTap {
    return {
      onEvent: (event: StreamEvent) => {
        if (event.type === 'response.output_text.delta') this.turnReply += event.delta;
      },
      onRoundEnd: () => undefined,
      onAbort: () => undefined,
    };
  }

  onTurnEnded(): void {
    // 攒下 Coo 这一轮的回复，下次上传时按时刻并进对话原文里。
    const reply = this.turnReply.trim();
    this.turnReply = '';
    if (!reply) return;
    this.replies.push({ ts: nowIso(this.opts.timezone), text: `[Coo] ${reply}` });
    if (this.replies.length > 200) this.replies.splice(0, this.replies.length - 200);
  }

  // ── 工具 ────────────────────────────────────────────────────────────

  private rememberTool(): ToolDef {
    return {
      ...HINDSIGHT_TOOL_DECLS[0],
      handler: async (args) => {
        const content = typeof args.text === 'string' ? args.text.trim() : '';
        if (!content) return '[bad input] text must not be empty';
        const context = typeof args.context === 'string' ? args.context.trim() : '';
        const tags = this.mergeTags(tagsOf(args.tags));
        const happenedAt = typeof args.happened_at === 'string' ? args.happened_at.trim() : '';
        const bank = this.bank();

        try {
          // 同一句话再写一次只会在库里多一条一样的记忆，写之前先看一眼有没有。
          if (this.opts.cfg.dedupeOnWrite) {
            const duplicate = await this.findDuplicate(bank, content);
            if (duplicate) return MODEL_TEXT.rememberDuplicate(duplicate);
          }

          const result = await this.api().retain(bank, [{
            content,
            ...(context ? { context } : {}),
            ...(tags.length ? { tags } : {}),
            ...(happenedAt ? { timestamp: happenedAt } : {}),
          }]);
          return result.async
            ? MODEL_TEXT.rememberAsync(bank)
            : MODEL_TEXT.rememberOk(result.items_count, bank, content.length);
        } catch (error) {
          return failure('hindsight_remember', error);
        }
      },
    };
  }

  /** 库里已经有一句一模一样的话时返回那句话，没有则返回 null。只看字面，不做语义判断。 */
  private async findDuplicate(bank: string, content: string): Promise<string | null> {
    const hits = await this.api().recall(bank, content, { maxTokens: 500 });
    const target = comparable(content);
    for (const hit of hits) {
      if (comparable(hit.text) === target) return hit.text;
    }
    return null;
  }

  private recallTool(): ToolDef {
    return {
      ...HINDSIGHT_TOOL_DECLS[1],
      handler: async (args) => {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        if (!query) return '[bad input] query must not be empty';
        const limit = clampInt(args.limit, 1, 20, 6);
        const tags = tagsOf(args.tags);

        try {
          const hits = await this.api().recall(this.bank(), query, {
            maxTokens: 1400,
            ...(tags.length ? { tags, tagsMatch: 'any' as const } : {}),
          });
          if (hits.length === 0) return MODEL_TEXT.recallEmpty(query);

          const lines = [MODEL_TEXT.recallHead(query, Math.min(hits.length, limit), this.bank()), ''];
          hits.slice(0, limit).forEach((hit, index) => {
            lines.push(MODEL_TEXT.recallLine(index + 1, hit, stamp(hit.mentioned_at ?? hit.occurred_start, this.opts.timezone)));
            lines.push('');
          });
          return lines.join('\n').trimEnd();
        } catch (error) {
          return failure('hindsight_recall', error);
        }
      },
    };
  }

  private reflectTool(): ToolDef {
    return {
      ...HINDSIGHT_TOOL_DECLS[2],
      handler: async (args) => {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        if (!query) return '[bad input] query must not be empty';
        const context = typeof args.context === 'string' ? args.context.trim() : '';

        try {
          const result = await this.api().reflect(this.bank(), query, {
            ...(context ? { context } : {}),
            timeoutMs: this.opts.cfg.reflectTimeoutMs,
          });
          const body = result.text.trim() || '(empty answer)';
          const head = result.facts.length
            ? MODEL_TEXT.reflectHead(query, result.facts.length)
            : MODEL_TEXT.reflectNoFacts(query);
          return `${head}\n\n${body}`;
        } catch (error) {
          return failure('hindsight_reflect', error);
        }
      },
    };
  }

  private pagesTool(): ToolDef {
    return {
      ...HINDSIGHT_TOOL_DECLS[3],
      handler: async (args) => {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        try {
          if (query) {
            const hits = await this.api().searchPages(this.bank(), query, clampInt(args.limit, 1, 20, 8));
            if (hits.length === 0) return MODEL_TEXT.pageSearchEmpty(query);
            const lines = [MODEL_TEXT.pageSearchHead(query, hits.length), ''];
            hits.forEach((hit, index) => {
              lines.push(MODEL_TEXT.pageHitLine(index + 1, hit, stamp(hit.updated_at, this.opts.timezone)));
              lines.push('');
            });
            return lines.join('\n').trimEnd();
          }

          const roots = await this.api().knowledgeTree(this.bank());
          if (roots.length === 0) return MODEL_TEXT.pagesEmpty(this.bank());
          const lines = [MODEL_TEXT.pagesHead(this.bank(), countPages(roots)), ''];
          appendNodes(lines, roots, 0, { left: PAGE_TREE_LIMIT });
          return lines.join('\n').trimEnd();
        } catch (error) {
          return failure('hindsight_pages', error);
        }
      },
    };
  }

  private statusTool(): ToolDef {
    return {
      ...HINDSIGHT_TOOL_DECLS[4],
      handler: async () => this.statusText(),
    };
  }

  private async statusText(): Promise<string> {
    const cfg = this.opts.cfg;
    const base = {
      baseUrl: cfg.baseUrl.trim(),
      bank: this.bank(),
      apiVersion: this.reachability?.apiVersion ?? '',
      reachable: this.reachability?.reachable ?? false,
      autoRemember: cfg.uploadScheduleEnabled || cfg.uploadIntervalEnabled,
      facts: null as number | null,
      documents: null as number | null,
      pending: null as number | null,
      failed: null as number | null,
      lastWrite: '',
      detail: '',
    };
    if (!base.reachable) {
      return MODEL_TEXT.status({ ...base, detail: this.reachability?.detail ?? '' });
    }
    try {
      const stats = await this.api().stats(base.bank);
      return MODEL_TEXT.status({
        ...base,
        facts: stats.total_nodes,
        documents: stats.total_documents,
        pending: stats.pending_operations,
        failed: stats.failed_operations,
        lastWrite: stamp(stats.last_memory_write_at, this.opts.timezone),
      });
    } catch (error) {
      // bank 还没建：这不是故障，第一次写入会创建它。
      if (error instanceof HindsightError && error.status === 404) {
        return MODEL_TEXT.status({ ...base, facts: 0, documents: 0, pending: 0, failed: 0, detail: MODEL_TEXT.bankMissing(base.bank) });
      }
      return MODEL_TEXT.status({ ...base, detail: `stats failed: ${messageOf(error)}` });
    }
  }

  // ── 按计划上传 ──────────────────────────────────────────────────────

  /** 每分钟评估一次计划：改配置、改时刻都不必重启。 */
  private scheduleUploads(): void {
    if (this.scheduler) clearInterval(this.scheduler);
    this.nextIntervalAt = null;
    this.nextDailyAt = null;
    this.scheduler = setInterval(() => this.evaluateSchedule(), 60_000);
    this.scheduler.unref?.();
    this.evaluateSchedule();
  }

  private evaluateSchedule(): void {
    const cfg = this.opts.cfg;
    const now = Date.now();

    if (!cfg.uploadIntervalEnabled) {
      this.nextIntervalAt = null;
      this.intervalMinutesInUse = 0;
    } else {
      const minutes = Math.max(15, Math.trunc(cfg.uploadIntervalMinutes) || 120);
      if (this.nextIntervalAt === null || minutes !== this.intervalMinutesInUse) {
        this.intervalMinutesInUse = minutes;
        this.nextIntervalAt = now + minutes * 60_000;
      }
    }

    if (!cfg.uploadScheduleEnabled) {
      this.nextDailyAt = null;
      this.scheduleAtInUse = '';
    } else {
      if (this.nextDailyAt === null || cfg.uploadScheduleAt !== this.scheduleAtInUse) {
        this.scheduleAtInUse = cfg.uploadScheduleAt;
        this.nextDailyAt = nextOccurrence(cfg.uploadScheduleAt, this.opts.timezone, now);
      }
    }

    const due: Array<'interval' | 'schedule'> = [];
    if (this.nextIntervalAt !== null && now >= this.nextIntervalAt) due.push('interval');
    if (this.nextDailyAt !== null && now >= this.nextDailyAt) due.push('schedule');
    if (due.length === 0) return;

    // 两个计划撞在一起只传一次；排期各自往后推。
    if (this.nextIntervalAt !== null && now >= this.nextIntervalAt) {
      this.nextIntervalAt = now + this.intervalMinutesInUse * 60_000;
    }
    if (this.nextDailyAt !== null && now >= this.nextDailyAt) {
      this.nextDailyAt = nextOccurrence(this.opts.cfg.uploadScheduleAt, this.opts.timezone, now + 60_000);
    }
    void this.upload(due.includes('interval') ? 'interval' : 'schedule');
  }

  /**
   * 把上次上传之后这一段对话的原文写进 bank。
   *
   * 正文由事件正文与 Coo 自己的回复按时刻拼成，图片按出现位置插进去；服务端自己做嵌入与抽事实，
   * 这里不写摘要。没有对话就什么也不发。
   */
  private upload(reason: 'interval' | 'schedule' | 'manual'): Promise<void> {
    const cfg = this.opts.cfg;
    const bank = this.bank();
    const to = this.host?.store.latestCursor() ?? this.cursor;
    const from = this.cursor + 1;
    this.cursor = Math.max(this.cursor, to);
    const events = this.host && to >= from ? this.host.store.range({ fromCursor: from, toCursor: to }) : [];
    const replies = this.replies;
    this.replies = [];

    const budget = { left: Math.max(0, cfg.maxImagesPerTurn), dropped: 0 };
    const transcript = buildTranscript(
      mergeByTime(events, replies).map((entry) => ({
        ts: entry.ts,
        type: entry.type,
        source: entry.source,
        text: entry.text,
        ...(entry.tags ? { tags: entry.tags } : {}),
        ...(entry.ephemeral ? { ephemeral: true as const } : {}),
        ...(entry.verbatim ? { verbatim: true as const } : {}),
        ...(entry.event ? { images: this.imagesOf(entry.event, budget) } : {}),
      })),
      {
        selfId: this.id,
        types: [...REMINDER_TYPES],
        maxChars: cfg.uploadMaxChars,
        assistantText: '',
        at: events[0]?.ts ?? nowIso(this.opts.timezone),
        timeZone: this.opts.timezone,
      },
    );
    if (transcript.lines === 0 && transcript.images === 0) {
      if (reason === 'manual') this.lastUpload = { at: Date.now(), ok: true, detail: 'nothing since the last upload' };
      return Promise.resolve();
    }

    const at = events[0]?.ts ?? nowIso(this.opts.timezone);
    const tags = this.mergeTags([]);
    const items = chunkTranscript(transcript, cfg.uploadMaxChars).map((blocks) => ({
      content: blocks.some((block) => block.type === 'image') ? blocks : blocks.map((block) => (block.type === 'text' ? block.text : '')).join('\n'),
      context: MODEL_TEXT.transcriptContext(this.opts.timezone),
      timestamp: at,
      ...(tags.length ? { tags } : {}),
    }));

    this.queue = this.queue.then(async () => {
      let note = '';
      try {
        await this.api().retain(bank, items);
      } catch (error) {
        if (transcript.images === 0) throw error;
        // 服务端的抽取模型看不了图时整条会被拒；退回纯文本，图片在通知里说明。
        await this.api().retain(
          bank,
          items.map((item) => ({
            ...item,
            content: Array.isArray(item.content)
              ? item.content.filter((block) => block.type === 'text').map((block) => (block.type === 'text' ? block.text : '')).join('\n')
              : item.content,
          })),
        );
        note = MODEL_TEXT.imagesRejectedInUpload(messageOf(error), transcript.images);
        this.host?.log.warn(note);
      }

      const detail = [
        `${items.length} item(s)`,
        `${transcript.lines} line(s)`,
        transcript.images ? `${transcript.images} image(s)` : '',
        budget.dropped ? `${budget.dropped} image(s) skipped over the size limit` : '',
      ].filter(Boolean).join(', ') + (note ? `; ${note}` : '');

      this.lastUpload = { at: Date.now(), ok: true, detail };
      this.host?.log.info(`uploaded a stretch of conversation into ${bank} (${reason})`, { detail });

      // 成功只留档，不吵醒她；图片被拒这类需要主人知道的事才投递。
      await this.notify(
        note ? 'hindsight.upload-failed' : 'hindsight.uploaded',
        note
          ? MODEL_TEXT.uploadImagesDropped(detail)
          : MODEL_TEXT.uploaded(detail),
        note ? true : false,
      );
    }).catch((error: unknown) => {
      const detail = messageOf(error);
      this.lastUpload = { at: Date.now(), ok: false, detail };
      this.host?.log.warn(MODEL_TEXT.rememberFailed(detail));
      return this.notify('hindsight.upload-failed', MODEL_TEXT.uploadFailed(detail), true);
    });

    return this.queue.catch(() => undefined);
  }

  /** 推一条上传结果。`deliver` 为 false 时只落库，不吵醒模型。 */
  private async notify(type: string, body: string, deliver: boolean): Promise<void> {
    const host = this.host;
    if (!host) return;
    await host.pushEvent({
      type,
      ts: nowIso(this.opts.timezone),
      source: this.id,
      origin: 'internal',
      senderKey: this.id,
      text: body,
    }, deliver ? { trigger: 'flush' } : { deliver: false });
  }

  /** 一条事件带的图片；超限的跳过并计数。 */
  private imagesOf(event: EventEnvelope, budget: { left: number; dropped: number }): TranscriptImage[] {
    const out: TranscriptImage[] = [];
    for (const blob of event.blobs ?? []) {
      if (budget.left <= 0) break;
      if (!blob.mime.startsWith('image/')) continue;
      const bytes = this.host?.blob(blob.handle);
      if (!bytes) {
        budget.dropped += 1;
        continue;
      }
      if (bytes.bytes.byteLength > this.opts.cfg.maxImageBytes) {
        budget.dropped += 1;
        this.host?.log.debug('image skipped: over the size limit', { bytes: bytes.bytes.byteLength });
        continue;
      }
      out.push({ mime: bytes.mime || blob.mime, base64: Buffer.from(bytes.bytes).toString('base64') });
      budget.left -= 1;
    }
    return out;
  }

  // ── 连接状态 ────────────────────────────────────────────────────────

  private scheduleProbe(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const seconds = this.opts.cfg.healthPollSec;
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    this.timer = setInterval(() => {
      void this.probe();
    }, Math.max(10, seconds) * 1000);
    this.timer.unref?.();
  }

  private async probe(): Promise<void> {
    const baseUrl = this.opts.cfg.baseUrl.trim();
    if (!baseUrl) {
      this.reachability = { reachable: false, apiVersion: '', detail: 'no server URL configured', checkedAt: Date.now() };
      return;
    }
    try {
      const version = await this.api().version();
      this.reachability = {
        reachable: true,
        apiVersion: version.api_version ?? '',
        detail: '',
        checkedAt: Date.now(),
      };
    } catch (error) {
      this.reachability = {
        reachable: false,
        apiVersion: '',
        detail: messageOf(error),
        checkedAt: Date.now(),
      };
    }
  }

  /** 状态灯与提示词共用的一行：此刻的整理计划。 */
  private uploadPlanLine(): string {
    const cfg = this.opts.cfg;
    const parts: string[] = [];
    if (cfg.uploadIntervalEnabled) parts.push(`每 ${Math.max(15, Math.trunc(cfg.uploadIntervalMinutes) || 120)} 分钟`);
    if (cfg.uploadScheduleEnabled) parts.push(`每天 ${cfg.uploadScheduleAt}`);
    if (parts.length === 0) return '没有定期整理，什么时候写由你自己判断。';
    return `这段对话会按计划整理：${parts.join('、')} 各一次，把两次之间说过的话原文写进记忆库。`
      + '留档的是原文，不需要为了存档逐句照抄；值得单独留下的结论仍然用 `hindsight_remember` 写。'
      + '整理失败或图片没能写进去时，你会收到一条通知，那时告诉主人。';
  }

  /** 状态灯与提示词共用的一行。 */
  private stateLine(): string {
    const baseUrl = this.opts.cfg.baseUrl.trim();
    if (!baseUrl) return 'no server URL configured';
    if (!this.reachability) return `not checked yet (${baseUrl})`;
    return this.reachability.reachable
      ? `reachable (${baseUrl}, API ${this.reachability.apiVersion || 'unknown'})`
      : `unreachable (${baseUrl}): ${this.reachability.detail}`;
  }

  // ── 面板 ────────────────────────────────────────────────────────────

  private async invoke(panel: string, method: string, args: unknown[]): Promise<unknown> {
    switch (`${panel}/${method}`) {
      case `${PANEL_CONNECTION}/state`:
        return this.connectionState();
      case `${PANEL_CONNECTION}/probe`:
        await this.probe();
        return this.connectionState();
      case `${PANEL_CONNECTION}/saveToken`: {
        const token = typeof args[0] === 'string' ? args[0].trim() : '';
        this.opts.storeSecret(HINDSIGHT_SECRET, token);
        return { tokenSet: token.length > 0 };
      }
      case `${PANEL_UPLOAD}/state`:
        return this.uploadState();
      case `${PANEL_UPLOAD}/now`:
        await this.upload('manual');
        return this.uploadState();
      case `${PANEL_MEMORIES}/search`: {
        const query = typeof args[0] === 'string' ? args[0].trim() : '';
        if (!query) return { hits: [] as HindsightRecallHit[] };
        const hits = await this.api().recall(this.bank(), query, { maxTokens: 1400 });
        return { hits: hits.slice(0, 20) };
      }
      case `${PANEL_MEMORIES}/reflect`: {
        const query = typeof args[0] === 'string' ? args[0].trim() : '';
        if (!query) return { text: '', facts: 0 };
        const result = await this.api().reflect(this.bank(), query, { timeoutMs: this.opts.cfg.reflectTimeoutMs });
        return { text: result.text, facts: result.facts.length };
      }
      case `${PANEL_MEMORIES}/recent`: {
        const rows = await this.api().recentMemories(this.bank(), 20);
        return { rows };
      }
      case `${PANEL_PAGES}/tree`:
        return { roots: await this.api().knowledgeTree(this.bank()) };
      case `${PANEL_PAGES}/search`: {
        const query = typeof args[0] === 'string' ? args[0].trim() : '';
        if (!query) return { hits: [] as HindsightPageHit[] };
        return { hits: await this.api().searchPages(this.bank(), query, 10) };
      }
      default:
        throw new Error(`${panel}/${method} 不是这个 World 的面板方法`);
    }
  }

  private async connectionState(): Promise<Record<string, unknown>> {
    const cfg = this.opts.cfg;
    const bank = this.bank();
    const state = {
      baseUrl: cfg.baseUrl.trim(),
      bank,
      reachable: this.reachability?.reachable ?? false,
      apiVersion: this.reachability?.apiVersion ?? '',
      detail: this.reachability?.detail ?? '',
      checkedAt: this.reachability?.checkedAt ?? 0,
      tags: parseTags(cfg.tags),
      tokenSet: this.opts.secret(HINDSIGHT_SECRET).trim().length > 0,
      stats: null as HindsightBankStats | null,
      banks: [] as string[],
    };
    if (!this.reachability?.reachable) return state;
    try {
      const [stats, banks] = await Promise.all([this.api().stats(bank), this.api().banks(30)]);
      return { ...state, stats, banks: banks.map((entry) => entry.bank_id) };
    } catch (error) {
      return { ...state, reachable: false, detail: messageOf(error) };
    }
  }

  /** 上传面板：计划、下次触发时刻、上次结果。 */
  private uploadState(): Record<string, unknown> {
    const cfg = this.opts.cfg;
    // 只数别人的事件：本 World 自己的上传通知不算待整理的对话。
    const pending = this.host
      ? this.host.store
        .range({ fromCursor: this.cursor + 1 })
        .filter((event) => event.source !== this.id).length
      : 0;
    return {
      scheduleEnabled: cfg.uploadScheduleEnabled,
      scheduleAt: cfg.uploadScheduleAt,
      intervalEnabled: cfg.uploadIntervalEnabled,
      intervalMinutes: cfg.uploadIntervalMinutes,
      maxChars: cfg.uploadMaxChars,
      maxImages: cfg.maxImagesPerTurn,
      nextIntervalAt: this.nextIntervalAt,
      nextDailyAt: this.nextDailyAt,
      pendingEvents: Math.max(0, pending),
      pendingReplies: this.replies.length,
      lastUploadAt: this.lastUpload?.at ?? null,
      lastUploadOk: this.lastUpload?.ok ?? null,
      lastUploadDetail: this.lastUpload?.detail ?? '',
    };
  }

  // ── 杂项 ────────────────────────────────────────────────────────────

  /** 客户端按地址与超时缓存：改了配置立刻换一个，不必重启。 */
  private api(): HindsightClient {
    const cfg = this.opts.cfg;
    const key = `${cfg.baseUrl.trim()}|${cfg.requestTimeoutMs}`;
    if (!this.client || this.clientKey !== key) {
      this.client = new HindsightClient({
        baseUrl: cfg.baseUrl,
        token: () => this.opts.secret(HINDSIGHT_SECRET),
        timeoutMs: cfg.requestTimeoutMs,
        ...(this.opts.fetch ? { fetch: this.opts.fetch } : {}),
      });
      this.clientKey = key;
    }
    return this.client;
  }

  private bank(): string {
    return this.opts.cfg.bankId.trim() || 'coopanion';
  }

  /** 配置里的标签 + 这次的标签，去重后按原顺序。 */
  private mergeTags(extra: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const tag of [...parseTags(this.opts.cfg.tags), ...extra]) {
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      out.push(tag);
    }
    return out;
  }
}

function tagsOf(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean);
  if (typeof raw === 'string') return raw.split(',').map((item) => item.trim()).filter(Boolean);
  return [];
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 待整理的一条事件，或 Coo 自己说过的一句话。 */
interface DigestEntry {
  ts: string;
  type: string;
  source: string;
  text: string;
  tags?: readonly string[];
  ephemeral?: true;
  /** Coo 的回复：已经选好，不再过类型与来源两道闸。 */
  verbatim?: true;
  /** 原始事件；图片从它身上取。Coo 的回复没有这个字段。 */
  event?: EventEnvelope;
}

/** 事件与 Coo 的回复按时刻合成一条流，顺序与当时一致。 */
export function mergeByTime(events: readonly EventEnvelope[], replies: ReadonlyArray<{ ts: string; text: string }>): DigestEntry[] {
  const out: DigestEntry[] = [];
  for (const event of events) {
    out.push({
      ts: event.ts,
      type: event.type,
      source: event.source,
      text: event.text,
      ...(event.tags ? { tags: event.tags } : {}),
      ...(event.ephemeral ? { ephemeral: true as const } : {}),
      event,
    });
  }
  for (const reply of replies) {
    out.push({ ts: reply.ts, type: 'hindsight.reply', source: 'hindsight.reply', text: reply.text, verbatim: true });
  }
  return out.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
}

/**
 * 把已拼好的正文按字数切成几条：服务端对一条正文有长度上限，切条比截断更保真。
 * 图片跟着它前面那段文字走。
 */
export function chunkTranscript(
  transcript: { blocks: readonly HindsightContentBlock[] },
  maxChars: number,
): HindsightContentBlock[][] {
  const chunks: HindsightContentBlock[][] = [];
  let current: HindsightContentBlock[] = [];
  let used = 0;
  for (const block of transcript.blocks) {
    if (block.type === 'image') {
      current.push(block);
      continue;
    }
    let text = block.text;
    while (text.length > 0) {
      const room = maxChars - used;
      if (room <= 0) {
        chunks.push(current);
        current = [];
        used = 0;
        continue;
      }
      const slice = text.slice(0, room);
      current.push({ type: 'text', text: slice });
      used += slice.length;
      text = text.slice(slice.length);
    }
  }
  if (current.length) chunks.push(current);
  return chunks.filter((chunk) => chunk.some((block) => block.type === 'image' || block.text.trim()));
}

/** `HH:mm` 按部署时区算下一次出现的时刻；时刻不合法返回 24 小时后。 */
export function nextOccurrence(clock: string, timeZone: string, from: number): number {
  const target = parseClock(clock);
  const now = new Date(from);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');
  if (target === null) return from + 24 * 60 * 60_000;
  let delta = target - (hour * 60 + minute);
  if (delta <= 0) delta += 24 * 60;
  return from + delta * 60_000;
}

/**
 * 比字面是否同一句话：去掉服务端附加的 `| When: …`、`| Involving: …`，再去掉标点与空白。
 * 只用来挡「同一句话又写一遍」，语义相近的不同说法照常写入。
 */
export function comparable(text: string): string {
  return text
    .replace(/\s*\|\s*When:[^|]*/gi, '')
    .replace(/\s*\|\s*Involving:[^|]*/gi, '')
    .replace(/[\s\u3000，。、,.!?！？；;：:「」『』（）()《》"'"'\-—…]/g, '')
    .toLowerCase();
}

/** 工具失败的回执：带上工具名，让模型知道是谁没成。 */
function failure(tool: string, error: unknown): string {
  return `[${tool} failed] ${messageOf(error)}`;
}

function countPages(nodes: readonly HindsightKnowledgeNode[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.kind === 'page') total += 1;
    for (const child of (node as { children?: HindsightKnowledgeNode[] }).children ?? []) {
      total += countPages([child]);
    }
  }
  return total;
}

function appendNodes(
  lines: string[],
  nodes: readonly HindsightKnowledgeNode[],
  depth: number,
  budget: { left: number },
): void {
  for (const node of nodes) {
    if (budget.left <= 0) return;
    budget.left -= 1;
    lines.push(MODEL_TEXT.pageLine(node, depth));
    const children = (node as { children?: HindsightKnowledgeNode[] }).children ?? [];
    if (children.length) appendNodes(lines, children, depth + 1, budget);
  }
}
