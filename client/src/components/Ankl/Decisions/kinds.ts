import type { TranslationKeys } from '~/hooks';

const KINDS: Record<string, TranslationKeys> = {
  work_identity: 'com_ankl_memory_kind_work_identity',
  note: 'com_ankl_memory_kind_note',
  fact: 'com_ankl_memory_kind_fact',
  file: 'com_ankl_memory_kind_file',
};

export function kindKey(kind: string): TranslationKeys {
  return KINDS[kind] ?? 'com_ankl_memory_kind_note';
}
