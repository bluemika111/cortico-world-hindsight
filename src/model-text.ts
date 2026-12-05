/**
 * 给模型看的文本：工具回执、事件正文、自动写入的 context。固定英文，不随界面语言变。
 *
 * 回执只陈述服务端回答了什么；哪条记忆该采信由模型判断，这里不替它下结论。
 */
import type { HindsightKnowledgeNode, HindsightMemoryRow, HindsightPageHit, HindsightRecallHit } from './client.ts';

const blank = (value: string | null | undefined): string => (value ?? '').trim();

/** `2026-11-07T14:28:06.882263+00:00` → `2026-11-07 22:28`（部署时区）。 */
export function stamp(iso: string | null | undefined, timeZone: string): string {
  const raw = blank(iso);
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export const MODEL_TEXT = {
  rememberOk: (count: number, bank: string, chars: number): string =>
    `Stored into bank "${bank}": ${count} item${count === 1 ? '' : 's'}, ${chars} characters.`
    + ' The server extracts facts in the background; a recall right after this may miss them.',

  rememberAsync: (bank: string): string =>
    `Queued for bank "${bank}". The server extracts in the background; nothing is searchable until it finishes.`,

  /** 库里已经有这句一样的话，没有重复写入。 */
  rememberDuplicate: (existing: string): string =>
    `Already in memory, word for word, so nothing was written: "${existing.trim()}". `
    + 'Write it again only if something actually changed; that is what supersedes the old one.',

  recallEmpty: (query: string): string => `Nothing in memory matches "${query}".`,

  recallHead: (query: string, hits: number, bank: string): string =>
    `recall "${query}" in bank "${bank}": ${hits} memory item${hits === 1 ? '' : 's'}.`,

  recallLine: (index: number, hit: HindsightRecallHit, when: string): string => {
    const parts = [`${index}. ${hit.text.trim()}`];
    const meta = [when, blank(hit.type), blank(hit.context)].filter((part) => part.length > 0);
    if (meta.length) parts.push(`   (${meta.join(' · ')})`);
    return parts.join('\n');
  },

  reflectHead: (query: string, facts: number): string =>
    `reflect "${query}": answer synthesized from memory (${facts} source fact${facts === 1 ? '' : 's'}).`,

  reflectNoFacts: (query: string): string =>
    `reflect "${query}": answer synthesized from memory; the server did not return the facts it drew on.`,

  /** bank 还没被创建：第一次写入会建它，这不是故障。 */
  bankMissing: (bank: string): string =>
    `bank "${bank}" does not exist yet; the first write creates it.`,

  pagesEmpty: (bank: string): string => `Bank "${bank}" has no knowledge page.`,
  pagesHead: (bank: string, count: number): string => `Knowledge pages in bank "${bank}": ${count}.`,
  pageLine: (node: HindsightKnowledgeNode, depth: number): string =>
    `${'  '.repeat(depth)}- ${node.name}${node.kind === 'folder' ? '/' : ''}`
    + (blank(node.description) ? ` — ${blank(node.description)}` : '')
    + (node.is_stale ? ' (stale)' : ''),

  pageSearchEmpty: (query: string): string => `No knowledge page matches "${query}".`,
  pageSearchHead: (query: string, hits: number): string => `Knowledge pages matching "${query}": ${hits}.`,
  pageHitLine: (index: number, hit: HindsightPageHit, when: string): string =>
    `${index}. ${hit.name}${when ? ` (updated ${when})` : ''}\n   ${hit.snippet.trim()}`,

  recentEmpty: (bank: string): string => `Bank "${bank}" holds no memory item.`,
  recentHead: (bank: string, total: number): string => `Most recent memory items in bank "${bank}" (${total} shown).`,
  memoryLine: (index: number, row: HindsightMemoryRow, when: string): string =>
    `${index}. ${row.text.trim()}${when ? `\n   (${when}${row.fact_type ? ` · ${row.fact_type}` : ''}${row.state && row.state !== 'valid' ? ` · ${row.state}` : ''})` : ''}`,

  status: (parts: {
    baseUrl: string;
    bank: string;
    apiVersion: string;
    reachable: boolean;
    autoRemember: boolean;
    facts: number | null;
    documents: number | null;
    pending: number | null;
    failed: number | null;
    lastWrite: string;
    detail: string;
  }): string => {
    const lines = [
      `Hindsight: ${parts.reachable ? 'reachable' : 'unreachable'} at ${parts.baseUrl || '(no URL configured)'}`,
      `bank: ${parts.bank}${parts.apiVersion ? ` · API ${parts.apiVersion}` : ''}`,
      `automatic retain: ${parts.autoRemember ? 'on' : 'off'}`,
    ];
    if (parts.reachable) {
      lines.push(
        `facts: ${parts.facts ?? '?'} · documents: ${parts.documents ?? '?'} · pending: ${parts.pending ?? 0} · failed: ${parts.failed ?? 0}`,
        `last write: ${parts.lastWrite || 'never'}`,
      );
    }
    if (parts.detail) lines.push(parts.detail);
    return lines.join('\n');
  },

  /**
   * 自动写入的 `context`：告诉抽取器这段话里谁是用户、谁是自己，以及时间是哪个时区的。
   * 别写长，它会出现在每条记忆的来处里。
   */
  transcriptContext: (timeZone: string): string =>
    'One finished turn of a desktop-companion conversation. The owner is "主人" or a console/chat display name; '
    + '[Coo] marks the pet\'s own replies, whose claims about itself are its claim, not established fact. '
    + `Every time in this transcript is local time in ${timeZone}; the stored UTC timestamps are the same moments.`,

  /** 自动写入失败时给操作者看的一行，进 World 日志。 */
  rememberFailed: (error: string): string => `automatic retain failed: ${error}`,

  /** 按计划上传成功：只落库，不吵醒模型。 */
  uploaded: (detail: string): string =>
    `The conversation since the last upload is now in long-term memory (${detail}). `
    + 'It is the full text, so the server extracts the facts itself; nothing else needs writing for this stretch.',

  /** 上传失败：投递给模型，让主人知道记忆没写进去。 */
  uploadFailed: (detail: string): string =>
    `[hindsight upload failed] The conversation since the last upload could not be written to memory: ${detail}. `
    + 'Tell the owner the memory may be missing this stretch.',

  /** 图片被服务端拒了，文字照常写入：投递给模型说明。 */
  uploadImagesDropped: (detail: string): string =>
    `[hindsight upload: images dropped] The text went in, but the images did not: ${detail}. `
    + 'The server\'s extraction model may not accept images.',

  imagesRejectedInUpload: (error: string, images: number): string =>
    `${images} image(s) rejected, text only: ${error}`,

  /** 服务端拒绝了图片：这一轮退回纯文本，日志里说明原因。 */
  imagesRejected: (error: string): string =>
    `retain with images was rejected, retrying as text: ${error}`,
} as const;
