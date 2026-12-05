import { describeTools, type WorldDefinition } from 'cortico/world.ts';
import { HINDSIGHT_DEFAULTS, type HindsightConfigSection } from './config.ts';
import { HINDSIGHT_TOOL_DECLS, HindsightWorld } from './world.ts';

export const HINDSIGHT: WorldDefinition<HindsightConfigSection> = {
  id: 'hindsight',
  label: 'Hindsight',
  defaults: () => ({ ...HINDSIGHT_DEFAULTS }),
  // `ctx.cfg` 是 `worlds.hindsight` 的活引用：地址、bank、超时与上传计划现读即生效。
  create: (ctx) =>
    new HindsightWorld({
      cfg: ctx.cfg,
      timezone: ctx.timezone,
      secret: (name) => ctx.secret(name),
      storeSecret: (name, value) => ctx.storeSecret(name, value),
    }),
  describe: {
    tools: describeTools(HINDSIGHT_TOOL_DECLS, {
      hindsight_remember: {
        zh: '把值得长期记住的事写进 Hindsight 记忆库。',
        en: 'Stores something worth remembering in the Hindsight bank.',
      },
      hindsight_recall: {
        zh: '按意思在记忆库里找相关的事实。',
        en: 'Searches long-term memory for stored facts about a topic.',
      },
      hindsight_reflect: {
        zh: '让记忆服务把相关问题综合成一段回答。',
        en: 'Has the memory server synthesize an answer from related memories.',
      },
      hindsight_pages: {
        zh: '列出或搜索记忆库里整理出的知识页面。',
        en: 'Lists or searches the knowledge pages of the bank.',
      },
      hindsight_status: {
        zh: '报服务地址、能否连上与记忆规模。',
        en: 'Reports the server, whether it is reachable, and how much memory there is.',
      },
    }),
    events: [
      {
        type: 'hindsight.uploaded',
        description: {
          zh: '按计划把这一段的完整对话写进了记忆库；只留档，不投递给模型。',
          en: 'A stretch of conversation was written into the bank on schedule; archived, not delivered to the model.',
        },
      },
      {
        type: 'hindsight.upload-failed',
        description: {
          zh: '按计划整理记忆失败，或图片被服务端拒了；这条会投递，让模型告诉主人。',
          en: 'A scheduled upload failed, or its images were rejected; this one is delivered so the model can tell the owner.',
        },
      },
    ],
  },
};
