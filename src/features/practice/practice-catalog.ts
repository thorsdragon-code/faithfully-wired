import type { Capacity } from '../capacity/capacity';
import { practiceSteps } from './practice-content.ts';
import { getScripturePassage } from './scripture.ts';

// Keep v1 content and stable step IDs available when adding a future version.
export const CURRENT_PRACTICE_ID = 'matthew-11-28-30-web-v1';

export function getPracticeContent(contentId: string, capacity: Capacity) {
  if (contentId !== CURRENT_PRACTICE_ID) {
    throw new Error('The saved practice content is not available in this app version.');
  }
  const steps = practiceSteps[capacity];
  const reading = steps.find((step) => step.kind === 'scripture');
  if (!reading) throw new Error('The practice needs a Scripture passage.');
  return { id: contentId, steps, passage: getScripturePassage(reading.passageId) };
}
