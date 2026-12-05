import type { ConfigGroup } from 'cortico/core/types.ts';
import type { Language } from 'cortico/core/language.ts';
import { text } from './strings.ts';

/** config.json 的 `worlds.hindsight` 段。全部现读，改完不需要重启。 */
export interface HindsightConfigSection {
  enabled: boolean;
  /** Hindsight 服务根地址。 */
  baseUrl: string;
  /** 写入与检索用的 bank。 */
  bankId: string;
  /** 每天在固定时刻提醒模型整理记忆。 */
  uploadScheduleEnabled: boolean;
  /** 提醒的时刻，`HH:mm`，按部署时区。 */
  uploadScheduleAt: string;
  /** 每隔一段时间整理一次。 */
  uploadIntervalEnabled: boolean;
  /** 间隔的分钟数。 */
  uploadIntervalMinutes: number;
  /** 一段上传正文的字数上限；超过就切成多条，不丢内容。 */
  uploadMaxChars: number;
  /** 一次提醒最多带几张图给 `hindsight_remember` 用。 */
  maxImagesPerTurn: number;
  /** 单张图片的字节上限，超过的跳过。 */
  maxImageBytes: number;
  /** 写记忆前先查一遍，同一句话已经在库里就不重复写。 */
  dedupeOnWrite: boolean;
  /** 每条记忆附带的标签，逗号分隔。 */
  tags: string;
  requestTimeoutMs: number;
  reflectTimeoutMs: number;
  /** 健康检查间隔；0 表示不自动检查。 */
  healthPollSec: number;
}

export const HINDSIGHT_DEFAULTS: HindsightConfigSection = {
  enabled: false,
  baseUrl: 'http://localhost:8888',
  bankId: 'coopanion',
  uploadScheduleEnabled: true,
  uploadScheduleAt: '22:00',
  uploadIntervalEnabled: true,
  uploadIntervalMinutes: 120,
  uploadMaxChars: 6000,
  maxImagesPerTurn: 4,
  maxImageBytes: 4_000_000,
  dedupeOnWrite: true,
  tags: 'source:chat, origin:coopanion',
  requestTimeoutMs: 20000,
  reflectTimeoutMs: 120000,
  healthPollSec: 60,
};

/** 提醒收哪些事件：对话，不含动作与环境状态。 */
export const REMINDER_TYPES = ['message', 'speech', 'answer'] as const;

/** `HH:mm` 解析成分钟数；不合格返回 null。 */
export function parseClock(raw: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

/** 访问密钥的环境变量名。面板写它，客户端每次请求现读。 */
export const HINDSIGHT_SECRET = 'HINDSIGHT_API_TOKEN';

/** 逗号分隔的表转数组，去掉空白项。标签与来源名单共用。 */
export function parseList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/** 标签表。 */
export const parseTags = parseList;

/** 配置组的 JSON Schema 声明。文案按界面语言给，键与取值规则各语言完全一致。 */
export function hindsightConfigGroup(language: Language): ConfigGroup {
  const t = text(language);
  return {
    id: 'world:hindsight',
    owner: 'world:hindsight',
    schema: {
      type: 'object',
      title: t.configTitle,
      description: t.configDescription,
      properties: {
        'worlds.hindsight.baseUrl': {
          type: 'string',
          title: t.baseUrlTitle,
          'x-hot': true,
          description: t.baseUrlDescription,
        },
        'worlds.hindsight.bankId': {
          type: 'string',
          title: t.bankIdTitle,
          'x-hot': true,
          description: t.bankIdDescription,
        },
        'worlds.hindsight.uploadScheduleEnabled': {
          type: 'boolean',
          title: t.uploadScheduleEnabledTitle,
          'x-hot': true,
          description: t.uploadScheduleEnabledDescription,
        },
        'worlds.hindsight.uploadScheduleAt': {
          type: 'string',
          title: t.uploadScheduleAtTitle,
          'x-hot': true,
          description: t.uploadScheduleAtDescription,
        },
        'worlds.hindsight.uploadIntervalEnabled': {
          type: 'boolean',
          title: t.uploadIntervalEnabledTitle,
          'x-hot': true,
          description: t.uploadIntervalEnabledDescription,
        },
        'worlds.hindsight.uploadIntervalMinutes': {
          type: 'integer',
          title: t.uploadIntervalMinutesTitle,
          minimum: 15,
          maximum: 1440,
          multipleOf: 5,
          'x-suffix': t.minutesSuffix,
          'x-hot': true,
          description: t.uploadIntervalMinutesDescription,
        },
        'worlds.hindsight.uploadMaxChars': {
          type: 'integer',
          title: t.uploadMaxCharsTitle,
          minimum: 500,
          maximum: 40000,
          multipleOf: 500,
          'x-hot': true,
          description: t.uploadMaxCharsDescription,
        },
        'worlds.hindsight.maxImagesPerTurn': {
          type: 'integer',
          title: t.maxImagesPerTurnTitle,
          minimum: 1,
          maximum: 12,
          'x-hot': true,
          description: t.maxImagesPerTurnDescription,
        },
        'worlds.hindsight.maxImageBytes': {
          type: 'integer',
          title: t.maxImageBytesTitle,
          minimum: 100_000,
          maximum: 20_000_000,
          multipleOf: 100_000,
          'x-scale': 1_000_000,
          'x-suffix': 'MB',
          'x-hot': true,
          description: t.maxImageBytesDescription,
        },
        'worlds.hindsight.dedupeOnWrite': {
          type: 'boolean',
          title: t.dedupeOnWriteTitle,
          'x-hot': true,
          description: t.dedupeOnWriteDescription,
        },
        'worlds.hindsight.tags': {
          type: 'string',
          title: t.tagsTitle,
          'x-hot': true,
          description: t.tagsDescription,
        },
        'worlds.hindsight.requestTimeoutMs': {
          type: 'integer',
          title: t.requestTimeoutTitle,
          minimum: 1000,
          maximum: 120000,
          multipleOf: 1000,
          'x-scale': 1000,
          'x-suffix': 's',
          'x-hot': true,
          description: t.requestTimeoutDescription,
        },
        'worlds.hindsight.reflectTimeoutMs': {
          type: 'integer',
          title: t.reflectTimeoutTitle,
          minimum: 10000,
          maximum: 600000,
          multipleOf: 1000,
          'x-scale': 1000,
          'x-suffix': 's',
          'x-hot': true,
          description: t.reflectTimeoutDescription,
        },
        'worlds.hindsight.healthPollSec': {
          type: 'integer',
          title: t.healthPollTitle,
          minimum: 0,
          maximum: 3600,
          multipleOf: 10,
          'x-suffix': 's',
          'x-hot': true,
          description: t.healthPollDescription,
        },
      },
    },
  };
}
