/** 包入口：默认导出 `WorldDefinition`，加载器按 `cortico.kind === 'world'` 认它。 */
import { HINDSIGHT } from './definition.ts';

export default HINDSIGHT;
export { HINDSIGHT };
export type { HindsightConfigSection } from './config.ts';
