/**
 * 一轮对话的拼装与取舍：什么算「这一轮说过的话」，什么样的轮次不值得记住。
 *
 * 纯逻辑，不碰网络也不碰事件库，World 把读出来的事件交给它。
 */
import type { HindsightContentBlock } from './client.ts';

/** 一张随事件来的图片，字节已经由 World 读好并编码。 */
export interface TranscriptImage {
  mime: string;
  /** base64，不带 `data:` 前缀。 */
  base64: string;
}

/** 拼装只需要事件里这几个字段，测试可以直接造。 */
export interface TranscriptEvent {
  ts: string;
  /** 事件类型，形如 `desktop-pet.message`；按最后一段判断它是不是对话。 */
  type: string;
  source: string;
  text: string;
  tags?: readonly string[];
  ephemeral?: true;
  /** 这条已经由调用方选好，不再过类型与来源两道闸。 */
  verbatim?: true;
  /** 这条事件带的图片，按出现顺序。 */
  images?: readonly TranscriptImage[];
}

export interface TranscriptOptions {
  /** 本 World 自己的 id：它推出的事件不进记录。 */
  selfId: string;
  /** 只收这些来源的事件；空数组或省略表示不按来源过滤。 */
  sources?: readonly string[];
  /** 只收类型最后一段是这些词的事件；空数组或省略表示不按类型过滤。 */
  types?: readonly string[];
  /** 正文上限，超出后从头截断。图片不计入这个长度。 */
  maxChars: number;
  /** 助手这一轮的回复，按流式增量拼好传进来；为空表示没有外部输出。 */
  assistantText: string;
  /** 这一轮的时间（ISO）。给了就在正文最前面写一行带偏移的本地时间。 */
  at?: string;
  /** 部署时区，IANA 名。与 `at` 一起用。 */
  timeZone?: string;
}

/** `desktop-pet.message` → `message`。 */
export function eventKind(type: string): string {
  const dot = type.lastIndexOf('.');
  return dot === -1 ? type : type.slice(dot + 1);
}

/**
 * `2026-11-08T14:35:00+08:00` + `Asia/Shanghai` → `2026-11-08 14:35 +08:00`。
 *
 * 服务端把时间存成 UTC，consolidation 把 UTC 时间交给模型时没有标时区，模型会把 06:35 读成
 * 「早上 6:35」。正文里写死带偏移的本地时间，抽取时就有明确依据，不必去猜那个时间字段。
 */
export function localStamp(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const zoneName = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const offset = zoneName.replace('GMT', '') || '+00:00';
  return `${clock} ${offset}`;
}

export interface Transcript {
  /** 完整正文（含时间行），发给服务端与写日志用。 */
  text: string;
  /** 发给服务端的正文：文本与图片按原顺序排。没有图片时就是一段文本。 */
  blocks: HindsightContentBlock[];
  /** 拼进来的事件条数，含助手回复；不含时间行。 */
  lines: number;
  /** 拼进来的图片张数。 */
  images: number;
  /** 对话正文的字数，不含时间行。判断这一轮值不值得写用它。 */
  bodyChars: number;
  truncated: boolean;
}

/**
 * 只保留真正说出口的内容：跳过本 World 自己的事件、状态快照、临时事件与空正文。
 *
 * 一轮里投递给模型的不止对话：换歌、被拎起来放到屏幕某处、游戏开局、天气变化都是事件，它们是
 * 环境状态而不是谁说了什么，写进记忆库只是噪声，还要付服务端的抽取成本。
 *
 * 两道闸都按需生效，留空即不过滤：
 * - `types` 看事件类型的最后一段。桌宠的对话与动作来自同一个 World，`desktop-pet.message` 是人说的话，
 *   `desktop-pet.touch` 是拎起来，只有类型能分开它们。
 * - `sources` 看来源 World，用来在接了多个对话通道时只留其中一个。
 *
 * 事件正文由产生方写好（控制台是 `[HH:MM] 名字: …`），这里不再加工，避免出现两层时间戳。
 * 图片留在它出现的位置：服务端按块顺序抽取，图与它前后的话才对得上。
 *
 * 给了 `at` 与 `timeZone` 时，正文最前面多一行带偏移的本地时间。事件正文里的 `[14:35]` 只有时分，
 * 服务端存的是 UTC，抽取时模型容易把 UTC 当本地时间；这一行把日期、时间与偏移写死。
 */
export function buildTranscript(events: readonly TranscriptEvent[], opts: TranscriptOptions): Transcript {
  const blocks: HindsightContentBlock[] = [];
  const texts: string[] = [];
  let images = 0;

  // 时间行只进正文，不算对话行：它不该让一个空轮次变得「值得记」。
  const header = opts.at && opts.timeZone ? `[${localStamp(opts.at, opts.timeZone)} ${opts.timeZone}]` : '';
  if (header) blocks.push({ type: 'text', text: header });

  for (const event of events) {
    if (event.source === opts.selfId) continue;
    if (!event.verbatim) {
      if (opts.sources?.length && !opts.sources.includes(event.source)) continue;
      if (opts.types?.length && !opts.types.includes(eventKind(event.type))) continue;
    }
    if (event.ephemeral) continue;
    if (event.tags?.includes('snapshot')) continue;

    const body = event.text.trim();
    if (body) {
      blocks.push({ type: 'text', text: body });
      texts.push(body);
    }
    for (const image of event.images ?? []) {
      blocks.push({ type: 'image', source: { type: 'base64', media_type: image.mime, data: image.base64 } });
      images += 1;
    }
  }

  const reply = opts.assistantText.trim();
  // 回复带发言方标记，服务端抽取时才知道谁说的。
  if (reply) {
    blocks.push({ type: 'text', text: `[Coo] ${reply}` });
    texts.push(`[Coo] ${reply}`);
  }

  const body = texts.join('\n');
  const whole = header ? `${header}\n${body}` : body;
  const truncated = whole.length > opts.maxChars;
  return {
    text: truncated ? whole.slice(0, opts.maxChars) : whole,
    blocks: truncated ? truncateBlocks(blocks, opts.maxChars) : blocks,
    lines: texts.length,
    images,
    bodyChars: body.trim().length,
    truncated,
  };
}

/** 截断只切文本块，图片块原样保留；切完没有文字的块丢掉。 */
function truncateBlocks(blocks: readonly HindsightContentBlock[], maxChars: number): HindsightContentBlock[] {
  let left = maxChars;
  const out: HindsightContentBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'image') {
      out.push(block);
      continue;
    }
    if (left <= 0) continue;
    const text = block.text.slice(0, left);
    left -= text.length;
    if (text.trim()) out.push({ type: 'text', text });
  }
  return out;
}

/**
 * 这一轮值不值得写。太短的（「嗯」「好」）与纯寒暄在记忆里只是噪声，写进去要花服务端的抽取成本。
 * 一次写入至少要有这么多字才算一段对话；只有图片没有文字时也算——图本身就是要记的东西。
 */
export const MIN_TRANSCRIPT_CHARS = 24;

export function worthRemembering(transcript: Transcript): boolean {
  if (transcript.lines === 0 && transcript.images === 0) return false;
  if (transcript.images > 0) return true;
  return transcript.bodyChars >= MIN_TRANSCRIPT_CHARS;
}
