// src/webui/client.ts
var zh = {
  connection: {
    title: "\u8FDE\u63A5",
    desc: "\u8FD9\u53F0\u673A\u5668\u8FDE\u7684\u662F\u54EA\u4E00\u53F0 Hindsight\uFF0C\u4EE5\u53CA\u5B83\u6B64\u523B\u7684\u6837\u5B50\u3002",
    status: "\u72B6\u6001",
    probe: "\u6D4B\u8BD5\u8FDE\u63A5",
    refresh: "\u5237\u65B0",
    endpoint: "\u5730\u5740",
    bank: "bank",
    version: "API \u7248\u672C",
    facts: "\u4E8B\u5B9E",
    documents: "\u6587\u6863",
    observations: "\u89C2\u5BDF",
    pending: "\u5F85\u5904\u7406",
    failed: "\u5931\u8D25",
    lastWrite: "\u6700\u8FD1\u5199\u5165",
    tags: "\u8BB0\u5FC6\u6807\u7B7E",
    on: "\u5F00",
    off: "\u5173",
    unset: "\u2014",
    never: "\u8FD8\u6CA1\u6709",
    tokenTitle: "\u8BBF\u95EE\u5BC6\u94A5",
    tokenDescription: "\u5199\u5165\u90E8\u7F72\u7684 .env\uFF08HINDSIGHT_API_TOKEN\uFF09\uFF0C\u4E0B\u6B21\u8BF7\u6C42\u751F\u6548\u3002\u7559\u7A7A\u8868\u793A\u8FD9\u53F0\u670D\u52A1\u4E0D\u9700\u8981\u9274\u6743\u3002",
    tokenSave: "\u4FDD\u5B58\u5BC6\u94A5",
    tokenSet: "\u5BC6\u94A5\u5DF2\u914D\u7F6E",
    tokenUnset: "\u6CA1\u6709\u914D\u7F6E\u5BC6\u94A5",
    tokenSaved: "\u5BC6\u94A5\u5DF2\u4FDD\u5B58",
    probeOk: "\u8FDE\u63A5\u6B63\u5E38",
    probeFailed: "\u8FDE\u4E0D\u4E0A",
    noEndpoint: "\u8FD8\u6CA1\u6709\u914D\u7F6E\u670D\u52A1\u5730\u5740\uFF0C\u53BB\u914D\u7F6E\u7EC4\u586B\u4E00\u4E2A\u3002",
    banks: "\u8FD9\u53F0\u670D\u52A1\u4E0A\u7684 bank"
  },
  memories: {
    title: "\u8BB0\u5FC6",
    desc: "\u6309\u610F\u601D\u627E\uFF0C\u6216\u770B\u6700\u8FD1\u5199\u8FDB\u53BB\u7684\u51E0\u6761\u3002",
    searchPlaceholder: "\u4F8B\u5982\u300C\u4E3B\u4EBA\u559C\u6B22\u4EC0\u4E48\u300D",
    search: "\u641C\u7D22",
    refresh: "\u5237\u65B0",
    recent: "\u6700\u8FD1\u5199\u5165",
    empty: "\u8FD9\u4E2A bank \u91CC\u8FD8\u6CA1\u6709\u8BB0\u5FC6\u3002",
    noHits: "\u6CA1\u6709\u627E\u5230\u76F8\u5173\u7684\u8BB0\u5FC6\u3002",
    reflectPlaceholder: "\u8BA9\u670D\u52A1\u7AEF\u628A\u76F8\u5173\u8BB0\u5FC6\u7EFC\u5408\u6210\u4E00\u6BB5\u56DE\u7B54",
    reflect: "\u590D\u76D8",
    reflecting: "\u590D\u76D8\u4E2D\uFF0C\u901A\u5E38\u8981\u5341\u51E0\u79D2\u2026",
    failed: "\u5931\u8D25"
  },
  pages: {
    title: "\u77E5\u8BC6\u9875\u9762",
    desc: "bank \u91CC\u7531\u670D\u52A1\u7AEF\u6574\u7406\u51FA\u7684\u9875\u9762\uFF0C\u9002\u5408\u5148\u6478\u6E05\u4E00\u4E2A\u8BDD\u9898\u3002",
    refresh: "\u5237\u65B0",
    searchPlaceholder: "\u5728\u8FD9\u53F0\u670D\u52A1\u7684\u77E5\u8BC6\u9875\u9762\u91CC\u627E",
    search: "\u641C\u7D22",
    empty: "\u8FD9\u4E2A bank \u91CC\u8FD8\u6CA1\u6709\u77E5\u8BC6\u9875\u9762\u3002",
    noHits: "\u6CA1\u6709\u5339\u914D\u7684\u9875\u9762\u3002",
    stale: "\u5F85\u5237\u65B0",
    failed: "\u5931\u8D25"
  },
  upload: {
    title: "\u4E0A\u4F20\u8BBE\u7F6E",
    desc: "\u5230\u70B9\u628A\u8FD9\u4E00\u6BB5\u7684\u5B8C\u6574\u5BF9\u8BDD\u5199\u8FDB\u8BB0\u5FC6\u5E93\uFF0C\u6458\u8981\u4EA4\u7ED9 Hindsight \u81EA\u5DF1\u505A\u3002",
    schedule: "\u5B9A\u65F6\u4E0A\u4F20",
    scheduleAt: "\u65F6\u523B",
    interval: "\u95F4\u9694\u4E0A\u4F20",
    intervalMinutes: "\u95F4\u9694",
    minutes: "\u5206\u949F",
    save: "\u4FDD\u5B58",
    saved: "\u5DF2\u4FDD\u5B58",
    now: "\u7ACB\u5373\u6574\u7406\u4E00\u6B21",
    uploading: "\u6574\u7406\u4E2D\u2026",
    nextDaily: "\u4E0B\u6B21\u5B9A\u65F6",
    nextInterval: "\u4E0B\u6B21\u95F4\u9694",
    pending: "\u5F85\u6574\u7406",
    pendingUnit: "\u6761\u5BF9\u8BDD",
    lastUpload: "\u4E0A\u6B21\u6574\u7406",
    never: "\u8FD8\u6CA1\u6709",
    nothing: "\u8FD9\u6BB5\u65F6\u95F4\u6CA1\u6709\u5BF9\u8BDD\uFF0C\u4EC0\u4E48\u4E5F\u6CA1\u5199",
    ok: "\u6210\u529F",
    bad: "\u5931\u8D25",
    hint: "\u5173\u6389\u4E24\u4E2A\u5F00\u5173\u5C31\u5B8C\u5168\u624B\u52A8\uFF1A\u53EA\u6709\u6A21\u578B\u81EA\u5DF1\u8C03\u8BB0\u5FC6\u5DE5\u5177\u65F6\u624D\u5199\u3002",
    failed: "\u5931\u8D25"
  }
};
var en = {
  connection: {
    title: "Connection",
    desc: "Which Hindsight server this process talks to, and what it currently answers.",
    status: "State",
    probe: "Test connection",
    refresh: "Refresh",
    endpoint: "URL",
    bank: "bank",
    version: "API version",
    facts: "Facts",
    documents: "Documents",
    observations: "Observations",
    pending: "Pending",
    failed: "Failed",
    lastWrite: "Last write",
    tags: "Memory tags",
    on: "on",
    off: "off",
    unset: "\u2014",
    never: "not yet",
    tokenTitle: "Access token",
    tokenDescription: "Written to the deployment .env as HINDSIGHT_API_TOKEN and used from the next call. Leave empty when the server needs no auth.",
    tokenSave: "Save token",
    tokenSet: "Token configured",
    tokenUnset: "No token configured",
    tokenSaved: "Token saved",
    probeOk: "Reachable",
    probeFailed: "Unreachable",
    noEndpoint: "No server URL configured yet. Set one in the config group.",
    banks: "Banks on this server"
  },
  memories: {
    title: "Memories",
    desc: "Search by meaning, or look at what was written most recently.",
    searchPlaceholder: 'e.g. "what does the owner like"',
    search: "Search",
    refresh: "Refresh",
    recent: "Recently written",
    empty: "This bank holds no memory yet.",
    noHits: "No matching memory.",
    reflectPlaceholder: "A question for the server to answer from memory",
    reflect: "Reflect",
    reflecting: "Reflecting; this usually takes tens of seconds\u2026",
    failed: "Failed"
  },
  pages: {
    title: "Knowledge pages",
    desc: "Pages the server synthesized for this bank; good for an overview of a subject.",
    refresh: "Refresh",
    searchPlaceholder: "Search the knowledge pages of this server",
    search: "Search",
    empty: "This bank holds no knowledge page yet.",
    noHits: "No matching page.",
    stale: "stale",
    failed: "Failed"
  },
  upload: {
    title: "Upload settings",
    desc: "At each trigger the full text of the conversation goes into the bank; summarizing is Hindsight's job.",
    schedule: "Upload daily",
    scheduleAt: "At",
    interval: "Upload on an interval",
    intervalMinutes: "Every",
    minutes: "min",
    save: "Save",
    saved: "Saved",
    now: "Upload now",
    uploading: "Uploading\u2026",
    nextDaily: "Next daily",
    nextInterval: "Next interval",
    pending: "Waiting",
    pendingUnit: "line(s)",
    lastUpload: "Last upload",
    never: "not yet",
    nothing: "No conversation in this stretch; nothing was written",
    ok: "ok",
    bad: "failed",
    hint: "With both switches off nothing uploads on its own: only the memory tools write.",
    failed: "Failed"
  }
};
var stringsFor = (language) => language.toLowerCase().startsWith("zh") ? zh : en;
function clock(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("sv-SE", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}
async function attempt(message, run, done, failLabel) {
  message.classList.remove("bad");
  try {
    const value = await run();
    message.textContent = done(value);
  } catch (error) {
    message.classList.add("bad");
    message.textContent = `${failLabel}: ${error instanceof Error ? error.message : String(error)}`;
  }
}
var connectionPanel = {
  mount: async (ctx) => {
    const S = stringsFor(ctx.language).connection;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });
    const status = ui.msgline(S.status);
    const refresh = ui.button(S.refresh);
    const probe = ui.button(S.probe);
    const bar = ui.rowbar();
    bar.append(refresh, probe, status);
    const facts = ui.table();
    const banks = ui.msgline("");
    const token = ui.input({ type: "password", placeholder: "HINDSIGHT_API_TOKEN" });
    const saveToken = ui.button(S.tokenSave, { variant: "primary" });
    const tokenRow = ui.rowbar();
    tokenRow.append(ui.field(S.tokenTitle, token), saveToken);
    const tokenNote = ui.msgline(S.tokenDescription);
    sheet.body.append(bar, facts.el, banks, ui.section(S.tokenTitle, S.tokenDescription), tokenRow, tokenNote);
    root.append(sheet.el);
    const render = (state) => {
      facts.clear();
      const rows = [
        [S.endpoint, state.baseUrl || S.unset],
        [S.bank, state.bank],
        [S.version, state.apiVersion || S.unset],
        [S.tags, state.tags.length ? state.tags.join(", ") : S.unset]
      ];
      if (state.stats) {
        rows.push(
          [S.facts, String(state.stats.total_nodes)],
          [S.documents, String(state.stats.total_documents)],
          [S.observations, String(state.stats.total_observations ?? 0)],
          [S.pending, String(state.stats.pending_operations)],
          [S.failed, String(state.stats.failed_operations)],
          [S.lastWrite, clock(state.stats.last_memory_write_at) || S.never]
        );
      }
      for (const [k, v] of rows) {
        facts.addRow([k, v]);
      }
      banks.textContent = state.banks.length ? `${S.banks}\uFF1A${state.banks.join(" \xB7 ")}` : "";
      token.placeholder = state.tokenSet ? S.tokenSet : "HINDSIGHT_API_TOKEN";
      status.textContent = !state.baseUrl ? S.noEndpoint : state.reachable ? `${S.probeOk} \xB7 API ${state.apiVersion || "?"}` : `${S.probeFailed}${state.detail ? ` \xB7 ${state.detail}` : ""}`;
      status.classList.toggle("bad", !state.reachable);
    };
    const load = async () => {
      await attempt(status, () => ctx.invoke("state", []), (state) => {
        render(state);
        return status.textContent ?? "";
      }, S.probeFailed);
    };
    refresh.addEventListener("click", () => void load(), { signal: ctx.signal });
    probe.addEventListener(
      "click",
      () => void attempt(status, () => ctx.invoke("probe", []), (state) => {
        render(state);
        return state.reachable ? S.probeOk : `${S.probeFailed}${state.detail ? ` \xB7 ${state.detail}` : ""}`;
      }, S.probeFailed),
      { signal: ctx.signal }
    );
    saveToken.addEventListener(
      "click",
      () => {
        const value = token.value;
        token.value = "";
        void attempt(tokenNote, () => ctx.invoke("saveToken", [value]), (result) => {
          tokenNote.classList.remove("bad");
          return result.tokenSet ? S.tokenSaved : S.tokenUnset;
        }, S.failed).then(load);
      },
      { signal: ctx.signal }
    );
    await load();
  }
};
var memoriesPanel = {
  mount: async (ctx) => {
    const S = stringsFor(ctx.language).memories;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });
    const query = ui.input({ type: "search", placeholder: S.searchPlaceholder });
    const search = ui.button(S.search, { variant: "primary" });
    const status = ui.msgline("");
    const searchBar = ui.rowbar();
    searchBar.append(query, search, status);
    const hits = ui.log({ variant: "conversation", maxHeight: "320px", empty: S.noHits });
    const question = ui.input({ placeholder: S.reflectPlaceholder });
    const reflect = ui.button(S.reflect);
    const reflectStatus = ui.msgline("");
    const reflectBar = ui.rowbar();
    reflectBar.append(question, reflect, reflectStatus);
    const recentBox = ui.table({ head: [S.recent], maxHeight: "calc(100vh - 420px)" });
    const refreshRecent = ui.button(S.refresh);
    const recentBar = ui.rowbar();
    recentBar.append(refreshRecent);
    sheet.body.append(
      searchBar,
      hits.el,
      ui.section(S.reflect, ""),
      reflectBar,
      ui.section(S.recent, ""),
      recentBar,
      recentBox.el
    );
    root.append(sheet.el);
    const runSearch = () => void attempt(status, () => ctx.invoke("search", [query.value]), (result) => {
      hits.clear();
      if (!result.hits.length) return S.noHits;
      for (const hit of result.hits) {
        const when = clock(hit.mentioned_at ?? hit.occurred_start);
        hits.append(hit.text, "plain");
        const meta = [when, hit.type, hit.context].filter((part) => !!part).join(" \xB7 ");
        if (meta) hits.append(meta, "dim");
        hits.append("", "dim");
      }
      return `${result.hits.length}`;
    }, S.failed);
    search.addEventListener("click", runSearch, { signal: ctx.signal });
    query.addEventListener("keydown", (event) => {
      if (event.key === "Enter") runSearch();
    }, { signal: ctx.signal });
    reflect.addEventListener(
      "click",
      () => void attempt(reflectStatus, async () => {
        reflectStatus.textContent = S.reflecting;
        return ctx.invoke("reflect", [question.value]);
      }, (result) => {
        hits.clear();
        hits.append(result.text || "(empty)", "plain");
        return `${result.facts}`;
      }, S.failed),
      { signal: ctx.signal }
    );
    const loadRecent = () => void attempt(status, () => ctx.invoke("recent", []), (result) => {
      recentBox.clear(S.empty);
      for (const row of result.rows) {
        const meta = [clock(row.mentioned_at ?? row.date), row.fact_type, row.context, row.state !== "valid" ? row.state : ""].filter((part) => !!part).join(" \xB7 ");
        recentBox.addRow([{ text: meta ? `${row.text}
${meta}` : row.text, cls: "txt" }]);
      }
      return `${result.rows.length}`;
    }, S.failed);
    refreshRecent.addEventListener("click", loadRecent, { signal: ctx.signal });
    await loadRecent();
  }
};
var pagesPanel = {
  mount: async (ctx) => {
    const S = stringsFor(ctx.language).pages;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });
    const refresh = ui.button(S.refresh, { variant: "primary" });
    const status = ui.msgline("");
    const bar = ui.rowbar();
    bar.append(refresh, status);
    const query = ui.input({ type: "search", placeholder: S.searchPlaceholder });
    const search = ui.button(S.search);
    const searchBar = ui.rowbar();
    searchBar.append(query, search);
    const list = ui.log({ variant: "conversation", maxHeight: "calc(100vh - 340px)", empty: S.empty });
    sheet.body.append(bar, searchBar, list.el);
    root.append(sheet.el);
    const renderTree = (nodes, depth) => {
      let pages = 0;
      for (const node of nodes) {
        list.append(
          `${"\u3000".repeat(depth)}${node.kind === "folder" ? "\u25B8" : "\xB7"} ${node.name}${node.is_stale ? ` (${S.stale})` : ""}`,
          node.kind === "folder" ? "dim" : "plain"
        );
        if (node.description) list.append(`${"\u3000".repeat(depth + 1)}${node.description}`, "dim");
        if (node.children?.length) pages += renderTree(node.children, depth + 1);
        if (node.kind === "page") pages += 1;
      }
      return pages;
    };
    const load = () => void attempt(status, () => ctx.invoke("tree", []), (result) => {
      list.clear();
      if (!result.roots.length) return S.empty;
      const pages = renderTree(result.roots, 0);
      return `${pages}`;
    }, S.failed);
    const runSearch = () => void attempt(status, () => ctx.invoke("search", [query.value]), (result) => {
      list.clear();
      if (!result.hits.length) return S.noHits;
      for (const hit of result.hits) {
        list.append(hit.name, "plain");
        if (hit.snippet) list.append(hit.snippet, "dim");
        const when = clock(hit.updated_at);
        if (when) list.append(when, "dim");
        list.append("", "dim");
      }
      return `${result.hits.length}`;
    }, S.failed);
    refresh.addEventListener("click", load, { signal: ctx.signal });
    search.addEventListener("click", runSearch, { signal: ctx.signal });
    query.addEventListener("keydown", (event) => {
      if (event.key === "Enter") runSearch();
    }, { signal: ctx.signal });
    await load();
  }
};
var uploadPanel = {
  mount: async (ctx) => {
    const S = stringsFor(ctx.language).upload;
    const { ui, root } = ctx;
    const sheet = ui.sheet({ title: S.title, desc: S.desc });
    const status = ui.msgline("");
    const now = ui.button(S.now, { variant: "primary" });
    const bar = ui.rowbar();
    bar.append(now, status);
    const schedule = ui.checkbox(S.schedule, { checked: true });
    const scheduleAt = ui.input({ placeholder: "22:00", cls: "mono" });
    const interval = ui.checkbox(S.interval, { checked: true });
    const intervalMinutes = ui.input({ type: "number", placeholder: "120" });
    const save = ui.button(S.save, { variant: "primary" });
    const scheduleRow = ui.rowbar();
    scheduleRow.append(schedule.el);
    const scheduleAtRow = ui.rowbar();
    scheduleAtRow.append(ui.field(S.scheduleAt, scheduleAt));
    const intervalRow = ui.rowbar();
    intervalRow.append(interval.el);
    const intervalRow2 = ui.rowbar();
    intervalRow2.append(ui.field(`${S.intervalMinutes}\uFF08${S.minutes}\uFF09`, intervalMinutes));
    const saveRow = ui.rowbar();
    saveRow.append(save);
    const hint = ui.msgline(S.hint);
    const facts = ui.table();
    sheet.body.append(bar, scheduleRow, scheduleAtRow, intervalRow, intervalRow2, saveRow, status, facts.el, hint);
    root.append(sheet.el);
    const render = (state) => {
      schedule.setChecked(state.scheduleEnabled);
      interval.setChecked(state.intervalEnabled);
      if (document.activeElement !== scheduleAt) scheduleAt.value = state.scheduleAt;
      if (document.activeElement !== intervalMinutes) intervalMinutes.value = String(state.intervalMinutes);
      facts.clear();
      const rows = [
        [S.nextDaily, state.nextDailyAt ? clock(new Date(state.nextDailyAt).toISOString()) : S.never],
        [S.nextInterval, state.nextIntervalAt ? clock(new Date(state.nextIntervalAt).toISOString()) : S.never],
        [S.pending, `${state.pendingEvents} ${S.pendingUnit}`],
        [S.lastUpload, state.lastUploadAt ? `${clock(new Date(state.lastUploadAt).toISOString())} \xB7 ${state.lastUploadOk ? S.ok : S.bad}${state.lastUploadDetail ? ` \xB7 ${state.lastUploadDetail}` : ""}` : S.never]
      ];
      for (const [k, v] of rows) facts.addRow([k, v]);
      return state.pendingEvents > 0 ? `${state.pendingEvents} ${S.pendingUnit}` : "";
    };
    const load = () => void attempt(status, () => ctx.invoke("state", []), render, S.failed);
    now.addEventListener(
      "click",
      () => void attempt(status, async () => {
        status.textContent = S.uploading;
        return ctx.invoke("now", []);
      }, (state) => {
        const result = render(state);
        return result || (state.lastUploadDetail || S.nothing);
      }, S.failed),
      { signal: ctx.signal }
    );
    save.addEventListener(
      "click",
      () => void attempt(status, async () => {
        const minutes = Math.max(15, Math.trunc(Number(intervalMinutes.value)) || 120);
        const message = await ctx.setConfig("world:hindsight", {
          "worlds.hindsight.uploadScheduleEnabled": schedule.checked,
          "worlds.hindsight.uploadScheduleAt": scheduleAt.value.trim() || "22:00",
          "worlds.hindsight.uploadIntervalEnabled": interval.checked,
          "worlds.hindsight.uploadIntervalMinutes": minutes
        });
        return message || S.saved;
      }, (text) => text, S.failed),
      { signal: ctx.signal }
    );
    await load();
    ctx.interval(() => void load(), 6e4);
  }
};
var client_default = {
  panels: {
    connection: connectionPanel,
    upload: uploadPanel,
    memories: memoriesPanel,
    pages: pagesPanel
  }
};
export {
  client_default as default
};
