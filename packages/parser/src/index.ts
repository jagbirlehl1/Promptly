export { normalizeExtractedText } from "./normalize.js";
export {
  estimatePages,
  estimateReadMinutes,
  MAX_PAGES_SESSION,
  WARN_PAGES_MIN,
  WORDS_PER_PAGE,
} from "./estimate.js";
export {
  clampSessionScope,
  countDialogueLinesByCharacter,
  defaultScopeForModel,
  estimatePagesFromElements,
  filterElementsByScope,
  isScopeOverMaxPages,
} from "./scope.js";
export {
  buildRehearsalLines,
  createRehearsalLineIterator,
} from "./sessionLine.js";
export type { RehearsalLine } from "./sessionLine.js";
export { languageHint } from "./language.js";
export { parseScriptText, isParseEmpty } from "./parse.js";
export type { ParseOptions } from "./parse.js";
export { applyCorrections } from "./corrections.js";
export type { CorrectionEdit, ChangeSpeakerEdit, RenameCharacterEdit } from "./corrections.js";
export {
  MERGE_DIALOGUE_SEPARATOR,
  mergeConsecutiveSameSpeakerDialogue,
} from "./mergeDialogue.js";
