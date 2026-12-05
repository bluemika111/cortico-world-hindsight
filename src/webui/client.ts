/**
 * Hindsight 的四个面板：连接、上传设置、记忆、知识页面。
 *
 * 面板只做两件事：把此刻的状态显示出来，把操作交给 `invoke`。地址、bank 与超时是配置组里的旋钮，
 * 这里不放重复的输入框；密钥必须走 .env，所以它在这里出现一次；上传计划在这一页里直接改。
 */
import type { WebUiPanel, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';

interface BankStats {
  total_nodes: number;
  total_documents: number;
  total_observations?: number;
  pending_operations: number;
  failed_operations: number;
  last_memory_write_at?: string | null;
}

interface ConnectionState {
  baseUrl: string;
  bank: string;
  reachable: boolean;
  apiVersion: string;
  detail: string;
  checkedAt: number;
  tags: string[];
  tokenSet: boolean;
  stats: BankStats | null;
  banks: string[];
}

interface UploadState {
  scheduleEnabled: boolean;
  scheduleAt: string;
  intervalEnabled: boolean;
  intervalMinutes: number;
  maxChars: number;
  maxImages: number;
  nextIntervalAt: number | null;
  nextDailyAt: number | null;
  pendingEvents: number;
  pendingReplies: number;
  lastUploadAt: number | null;
  lastUploadOk: boolean | null;
  lastUploadDetail: string;
}

interface RecallHit {
  id: string;
  text: string;
  type?: string | null;
  context?: string | null;
  mentioned_at?: string | null;
  occurred_start?: string | null;
}

interface MemoryRow {
  id: string;
  text: string;
  fact_type?: string | null;
  context?: string | null;
  mentioned_at?: string | null;
  date?: string | null;
  state?: string | null;
}

interface PageNode {
  id: string;
  kind: 'folder' | 'page';
  name: string;
  description?: string | null;
  is_stale?: boolean | null;
  timestamp?: string | null;
  children?: PageNode[];
}

const zh = {
  connection: {
    title: '连接',
    desc: '这台机器连的是哪一台 Hindsight，以及它此刻的样子。',
    status: '状态',
    probe: '测试连接',
    refresh: '刷新',
    endpoint: '地址',
    bank: 'bank',
    version: 'API 版本',
    facts: '事实',
    documents: '文档',
    observations: '观察',
    pending: '待处理',
    failed: '失败',
    lastWrite: '最近写入',
    tags: '记忆标签',
    on: '开',
    off: '关',
    unset: '—',
    never: '还没有',
    tokenTitle: '访问密钥',
    tokenDescription: '写入部署的 .env（HINDSIGHT_API_TOKEN），下次请求生效。留空表示这台服务不需要鉴权。',
    tokenSave: '保存密钥',
    tokenSet: '密钥已配置',
    tokenUnset: '没有配置密钥',
    tokenSaved: '密钥已保存',
    probeOk: '连接正常',
    probeFailed: '连不上',
    noEndpoint: '还没有配置服务地址，去配置组填一个。',
    banks: '这台服务上的 bank',
  },
  memories: {
    title: '记忆',
    desc: '按意思找，或看最近写进去的几条。',
    searchPlaceholder: '例如「主人喜欢什么」',
    search: '搜索',
    refresh: '刷新',
    recent: '最近写入',
    empty: '这个 bank 里还没有记忆。',
    noHits: '没有找到相关的记忆。',
    reflectPlaceholder: '让服务端把相关记忆综合成一段回答',
    reflect: '复盘',
    reflecting: '复盘中，通常要十几秒…',
    failed: '失败',
  },
  pages: {
    title: '知识页面',
    desc: 'bank 里由服务端整理出的页面，适合先摸清一个话题。',
    refresh: '刷新',
    searchPlaceholder: '在这台服务的知识页面里找',
    search: '搜索',
    empty: '这个 bank 里还没有知识页面。',
    noHits: '没有匹配的页面。',
    stale: '待刷新',
    failed: '失败',
  },
  upload: {
    title: '上传设置',
    desc: '到点把这一段的完整对话写进记忆库，摘要交给 Hindsight 自己做。',
    schedule: '定时上传',
    scheduleAt: '时刻',
    interval: '间隔上传',
    intervalMinutes: '间隔',
    minutes: '分钟',
    save: '保存',
    saved: '已保存',
    now: '立即整理一次',
    uploading: '整理中…',
    nextDaily: '下次定时',
    nextInterval: '下次间隔',
    pending: '待整理',
    pendingUnit: '条对话',
    lastUpload: '上次整理',
    never: '还没有',
    nothing: '这段时间没有对话，什么也没写',
    ok: '成功',
    bad: '失败',
    hint: '关掉两个开关就完全手动：只有模型自己调记忆工具时才写。',
    failed: '失败',
  },
};

const en: typeof zh = {
  connection: {
    title: 'Connection',
    desc: 'Which Hindsight server this process talks to, and what it currently answers.',
    status: 'State',
    probe: 'Test connection',
    refresh: 'Refresh',
    endpoint: 'URL',
    bank: 'bank',
    version: 'API version',
    facts: 'Facts',
    documents: 'Documents',
    observations: 'Observations',
    pending: 'Pending',
    failed: 'Failed',
    lastWrite: 'Last write',
    tags: 'Memory tags',
    on: 'on',
    off: 'off',
    unset: '—',
    never: 'not yet',
    tokenTitle: 'Access token',
    tokenDescription: 'Written to the deployment .env as HINDSIGHT_API_TOKEN and used from the next call. Leave empty when the server needs no auth.',
    tokenSave: 'Save token',
    tokenSet: 'Token configured',
    tokenUnset: 'No token configured',
    tokenSaved: 'Token saved',
    probeOk: 'Reachable',
    probeFailed: 'Unreachable',
    noEndpoint: 'No server URL configured yet. Set one in the config group.',
    banks: 'Banks on this server',
  },
  memories: {
    title: 'Memories',
    desc: 'Search by meaning, or look at what was written most recently.',
    searchPlaceholder: 'e.g. "what does the owner like"',
    search: 'Search',
    refresh: 'Refresh',
    recent: 'Recently written',
    empty: 'This bank holds no memory yet.',
    noHits: 'No matching memory.',
    reflectPlaceholder: 'A question for the server to answer from memory',
    reflect: 'Reflect',
    reflecting: 'Reflecting; this usually takes tens of seconds…',
    failed: 'Failed',
  },
  pages: {
    title: 'Knowledge pages',
    desc: 'Pages the server synthesized for this bank; good for an overview of a subject.',
    refresh: 'Refresh',
    searchPlaceholder: 'Search the knowledge pages of this server',
    search: 'Search',
    empty: 'This bank holds no knowledge page yet.',
    noHits: 'No matching page.',
    stale: 'stale',
    failed: 'Failed',
  },
  upload: {
    title: 'Upload settings',
    desc: 'At each trigger the full text of the conversation goes into the bank; summarizing is Hindsight\'s job.',
    schedule: 'Upload daily',
    scheduleAt: 'At',
    interval: 'Upload on an interval',
    intervalMinutes: 'Every',
    minutes: 'min',
    save: 'Save',
    saved: 'Saved',
    now: 'Upload now',
    uploading: 'Uploading…',
    nextDaily: 'Next daily',
    nextInterval: 'Next interval',
    pending: 'Waiting',
    pendingUnit: 'line(s)',
    lastUpload: 'Last upload',
    never: 'not yet',
    nothing: 'No conversation in this stretch; nothing was written',
    ok: 'ok',
    bad: 'failed',
    hint: 'With both switches off nothing uploads on its own: only the memory tools write.',
    failed: 'Failed',
  },
};

const stringsFor = (language: string) => (language.toLowerCase().startsWith('zh') ? zh : en);

function clock(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('sv-SE', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** 一次按钮动作：跑起来、把结果写进一行消息。失败不抛到界面上。 */
async function attempt<T>(
  message: HTMLElement,
  run: () => Promise<T>,
  done: (value: T) => string,
  failLabel: string,
): Promise<void> {
  message.classList.remove('bad');
  try {
    const value = await run();
    message.textContent = done(value);
  } catch (error) {
    message.classList.add('bad');
    message.textContent = `${failLabel}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

const connectionPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const S = stringsFor(ctx.language).connection;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });
    const status = ui.msgline(S.status);
    const refresh = ui.button(S.refresh);
    const probe = ui.button(S.probe);
    const bar = ui.rowbar();
    bar.append(refresh, probe, status);

    const facts = ui.table();
    const banks = ui.msgline('');

    const token = ui.input({ type: 'password', placeholder: 'HINDSIGHT_API_TOKEN' });
    const saveToken = ui.button(S.tokenSave, { variant: 'primary' });
    const tokenRow = ui.rowbar();
    tokenRow.append(ui.field(S.tokenTitle, token), saveToken);
    const tokenNote = ui.msgline(S.tokenDescription);

    sheet.body.append(bar, facts.el, banks, ui.section(S.tokenTitle, S.tokenDescription), tokenRow, tokenNote);
    root.append(sheet.el);

    const render = (state: ConnectionState) => {
      facts.clear();
      const rows: Array<[string, string]> = [
        [S.endpoint, state.baseUrl || S.unset],
        [S.bank, state.bank],
        [S.version, state.apiVersion || S.unset],
        [S.tags, state.tags.length ? state.tags.join(', ') : S.unset],
      ];
      if (state.stats) {
        rows.push(
          [S.facts, String(state.stats.total_nodes)],
          [S.documents, String(state.stats.total_documents)],
          [S.observations, String(state.stats.total_observations ?? 0)],
          [S.pending, String(state.stats.pending_operations)],
          [S.failed, String(state.stats.failed_operations)],
          [S.lastWrite, clock(state.stats.last_memory_write_at) || S.never],
        );
      }
      for (const [k, v] of rows) {
        facts.addRow([k, v]);
      }
      banks.textContent = state.banks.length ? `${S.banks}：${state.banks.join(' · ')}` : '';
      token.placeholder = state.tokenSet ? S.tokenSet : 'HINDSIGHT_API_TOKEN';
      status.textContent = !state.baseUrl
        ? S.noEndpoint
        : state.reachable
          ? `${S.probeOk} · API ${state.apiVersion || '?'}`
          : `${S.probeFailed}${state.detail ? ` · ${state.detail}` : ''}`;
      status.classList.toggle('bad', !state.reachable);
    };

    const load = async () => {
      await attempt(status, () => ctx.invoke<ConnectionState>('state', []), (state) => {
        render(state);
        return status.textContent ?? '';
      }, S.probeFailed);
    };

    refresh.addEventListener('click', () => void load(), { signal: ctx.signal });
    probe.addEventListener(
      'click',
      () => void attempt(status, () => ctx.invoke<ConnectionState>('probe', []), (state) => {
        render(state);
        return state.reachable ? S.probeOk : `${S.probeFailed}${state.detail ? ` · ${state.detail}` : ''}`;
      }, S.probeFailed),
      { signal: ctx.signal },
    );
    saveToken.addEventListener(
      'click',
      () => {
        const value = token.value;
        token.value = '';
        void attempt(tokenNote, () => ctx.invoke<{ tokenSet: boolean }>('saveToken', [value]), (result) => {
          tokenNote.classList.remove('bad');
          return result.tokenSet ? S.tokenSaved : S.tokenUnset;
        }, S.failed).then(load);
      },
      { signal: ctx.signal },
    );

    await load();
  },
};

const memoriesPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const S = stringsFor(ctx.language).memories;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });

    const query = ui.input({ type: 'search', placeholder: S.searchPlaceholder });
    const search = ui.button(S.search, { variant: 'primary' });
    const status = ui.msgline('');
    const searchBar = ui.rowbar();
    searchBar.append(query, search, status);

    const hits = ui.log({ variant: 'conversation', maxHeight: '320px', empty: S.noHits });

    const question = ui.input({ placeholder: S.reflectPlaceholder });
    const reflect = ui.button(S.reflect);
    const reflectStatus = ui.msgline('');
    const reflectBar = ui.rowbar();
    reflectBar.append(question, reflect, reflectStatus);

    const recentBox = ui.table({ head: [S.recent], maxHeight: 'calc(100vh - 420px)' });
    const refreshRecent = ui.button(S.refresh);
    const recentBar = ui.rowbar();
    recentBar.append(refreshRecent);

    sheet.body.append(
      searchBar,
      hits.el,
      ui.section(S.reflect, ''),
      reflectBar,
      ui.section(S.recent, ''),
      recentBar,
      recentBox.el,
    );
    root.append(sheet.el);

    const runSearch = () =>
      void attempt(status, () => ctx.invoke<{ hits: RecallHit[] }>('search', [query.value]), (result) => {
        hits.clear();
        if (!result.hits.length) return S.noHits;
        for (const hit of result.hits) {
          const when = clock(hit.mentioned_at ?? hit.occurred_start);
          hits.append(hit.text, 'plain');
          const meta = [when, hit.type, hit.context].filter((part) => !!part).join(' · ');
          if (meta) hits.append(meta, 'dim');
          hits.append('', 'dim');
        }
        return `${result.hits.length}`;
      }, S.failed);

    search.addEventListener('click', runSearch, { signal: ctx.signal });
    query.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') runSearch();
    }, { signal: ctx.signal });

    reflect.addEventListener(
      'click',
      () =>
        void attempt(reflectStatus, async () => {
          reflectStatus.textContent = S.reflecting;
          return ctx.invoke<{ text: string; facts: number }>('reflect', [question.value]);
        }, (result) => {
          hits.clear();
          hits.append(result.text || '(empty)', 'plain');
          return `${result.facts}`;
        }, S.failed),
      { signal: ctx.signal },
    );

    const loadRecent = () =>
      void attempt(status, () => ctx.invoke<{ rows: MemoryRow[] }>('recent', []), (result) => {
        recentBox.clear(S.empty);
        for (const row of result.rows) {
          const meta = [clock(row.mentioned_at ?? row.date), row.fact_type, row.context, row.state !== 'valid' ? row.state : '']
            .filter((part) => !!part)
            .join(' · ');
          recentBox.addRow([{ text: meta ? `${row.text}\n${meta}` : row.text, cls: 'txt' }]);
        }
        return `${result.rows.length}`;
      }, S.failed);

    refreshRecent.addEventListener('click', loadRecent, { signal: ctx.signal });

    await loadRecent();
  },
};

const pagesPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const S = stringsFor(ctx.language).pages;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });

    const refresh = ui.button(S.refresh, { variant: 'primary' });
    const status = ui.msgline('');
    const bar = ui.rowbar();
    bar.append(refresh, status);

    const query = ui.input({ type: 'search', placeholder: S.searchPlaceholder });
    const search = ui.button(S.search);
    const searchBar = ui.rowbar();
    searchBar.append(query, search);

    const list = ui.log({ variant: 'conversation', maxHeight: 'calc(100vh - 340px)', empty: S.empty });

    sheet.body.append(bar, searchBar, list.el);
    root.append(sheet.el);

    const renderTree = (nodes: PageNode[], depth: number): number => {
      let pages = 0;
      for (const node of nodes) {
        list.append(
          `${'　'.repeat(depth)}${node.kind === 'folder' ? '▸' : '·'} ${node.name}${node.is_stale ? ` (${S.stale})` : ''}`,
          node.kind === 'folder' ? 'dim' : 'plain',
        );
        if (node.description) list.append(`${'　'.repeat(depth + 1)}${node.description}`, 'dim');
        if (node.children?.length) pages += renderTree(node.children, depth + 1);
        if (node.kind === 'page') pages += 1;
      }
      return pages;
    };

    const load = () =>
      void attempt(status, () => ctx.invoke<{ roots: PageNode[] }>('tree', []), (result) => {
        list.clear();
        if (!result.roots.length) return S.empty;
        const pages = renderTree(result.roots, 0);
        return `${pages}`;
      }, S.failed);

    const runSearch = () =>
      void attempt(status, () => ctx.invoke<{ hits: Array<{ id: string; name: string; snippet: string; score: number; updated_at?: string | null }> }>('search', [query.value]), (result) => {
        list.clear();
        if (!result.hits.length) return S.noHits;
        for (const hit of result.hits) {
          list.append(hit.name, 'plain');
          if (hit.snippet) list.append(hit.snippet, 'dim');
          const when = clock(hit.updated_at);
          if (when) list.append(when, 'dim');
          list.append('', 'dim');
        }
        return `${result.hits.length}`;
      }, S.failed);

    refresh.addEventListener('click', load, { signal: ctx.signal });
    search.addEventListener('click', runSearch, { signal: ctx.signal });
    query.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') runSearch();
    }, { signal: ctx.signal });

    await load();
  },
};

const uploadPanel: WebUiPanel = {
  mount: async (ctx: WebUiPanelContext) => {
    const S = stringsFor(ctx.language).upload;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });

    const status = ui.msgline('');
    const now = ui.button(S.now, { variant: 'primary' });
    const bar = ui.rowbar();
    bar.append(now, status);

    const schedule = ui.checkbox(S.schedule, { checked: true });
    const scheduleAt = ui.input({ placeholder: '22:00', cls: 'mono' });
    const interval = ui.checkbox(S.interval, { checked: true });
    const intervalMinutes = ui.input({ type: 'number', placeholder: '120' });
    const save = ui.button(S.save, { variant: 'primary' });

    const scheduleRow = ui.rowbar();
    scheduleRow.append(schedule.el);
    const scheduleAtRow = ui.rowbar();
    scheduleAtRow.append(ui.field(S.scheduleAt, scheduleAt));
    const intervalRow = ui.rowbar();
    intervalRow.append(interval.el);
    const intervalRow2 = ui.rowbar();
    intervalRow2.append(ui.field(`${S.intervalMinutes}（${S.minutes}）`, intervalMinutes));
    const saveRow = ui.rowbar();
    saveRow.append(save);
    const hint = ui.msgline(S.hint);

    const facts = ui.table();
    sheet.body.append(bar, scheduleRow, scheduleAtRow, intervalRow, intervalRow2, saveRow, status, facts.el, hint);
    root.append(sheet.el);

    const render = (state: UploadState) => {
      schedule.setChecked(state.scheduleEnabled);
      interval.setChecked(state.intervalEnabled);
      if (document.activeElement !== scheduleAt) scheduleAt.value = state.scheduleAt;
      if (document.activeElement !== intervalMinutes) intervalMinutes.value = String(state.intervalMinutes);

      facts.clear();
      const rows: Array<[string, string]> = [
        [S.nextDaily, state.nextDailyAt ? clock(new Date(state.nextDailyAt).toISOString()) : S.never],
        [S.nextInterval, state.nextIntervalAt ? clock(new Date(state.nextIntervalAt).toISOString()) : S.never],
        [S.pending, `${state.pendingEvents} ${S.pendingUnit}`],
        [S.lastUpload, state.lastUploadAt
          ? `${clock(new Date(state.lastUploadAt).toISOString())} · ${state.lastUploadOk ? S.ok : S.bad}${state.lastUploadDetail ? ` · ${state.lastUploadDetail}` : ''}`
          : S.never],
      ];
      for (const [k, v] of rows) facts.addRow([k, v]);

      return state.pendingEvents > 0 ? `${state.pendingEvents} ${S.pendingUnit}` : '';
    };

    const load = () =>
      void attempt(status, () => ctx.invoke<UploadState>('state', []), render, S.failed);

    now.addEventListener(
      'click',
      () =>
        void attempt(status, async () => {
          status.textContent = S.uploading;
          return ctx.invoke<UploadState>('now', []);
        }, (state) => {
          const result = render(state);
          return result || (state.lastUploadDetail || S.nothing);
        }, S.failed),
      { signal: ctx.signal },
    );

    save.addEventListener(
      'click',
      () =>
        void attempt(status, async () => {
          const minutes = Math.max(15, Math.trunc(Number(intervalMinutes.value)) || 120);
          const message = await ctx.setConfig('world:hindsight', {
            'worlds.hindsight.uploadScheduleEnabled': schedule.checked,
            'worlds.hindsight.uploadScheduleAt': scheduleAt.value.trim() || '22:00',
            'worlds.hindsight.uploadIntervalEnabled': interval.checked,
            'worlds.hindsight.uploadIntervalMinutes': minutes,
          });
          return message || S.saved;
        }, (text) => text, S.failed),
      { signal: ctx.signal },
    );

    await load();
    // 每分钟刷新一次排队条数与下次时刻，面板开着时看得出计划在走。
    ctx.interval(() => void load(), 60_000);
  },
};

export default {
  panels: {
    connection: connectionPanel,
    upload: uploadPanel,
    memories: memoriesPanel,
    pages: pagesPanel,
  },
};
