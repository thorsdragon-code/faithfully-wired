import type { Capacity } from '@/features/capacity/capacity';
import type { PassageId } from '@/features/practice/scripture';

type StepBase = { id: string; title: string };
export type PracticeStep = StepBase & (
  | { kind: 'scripture'; passageId: PassageId }
  | { kind: 'context'; text: string }
  | { kind: 'reflection'; prompt: string }
  | { kind: 'prayer'; prompt: string }
);

const read: PracticeStep = { id: 'read', title: 'Read', kind: 'scripture', passageId: 'matthew-11-28-30-web' };

export const practiceSteps: Record<Capacity, readonly [PracticeStep, ...PracticeStep[]]> = {
  'very-little': [
    read,
    { id: 'notice', title: 'Notice', kind: 'reflection', prompt: 'What word or phrase stands out to you?' },
    { id: 'pray', title: 'Pray', kind: 'prayer', prompt: 'What would you like to bring to Christ right now?' },
  ],
  'can-engage': [
    read,
    { id: 'observe', title: 'Observe', kind: 'reflection', prompt: 'What does Jesus invite people to do, and what does he promise?' },
    { id: 'reflect', title: 'Reflect', kind: 'reflection', prompt: 'Where are you carrying something heavily right now?' },
    { id: 'respond', title: 'Respond', kind: 'reflection', prompt: 'What might it look like to come to Christ with that today?' },
    { id: 'pray', title: 'Pray', kind: 'prayer', prompt: 'Write a prayer if that would help you respond.' },
  ],
  'go-deeper': [
    read,
    {
      id: 'context', title: 'Context', kind: 'context',
      text: 'Matthew 11 describes different responses to Jesus, including questions about him and resistance to his ministry. The chapter closes with Jesus inviting those who labor and are heavily burdened to come to him, take his yoke, and learn from him.',
    },
    { id: 'observe', title: 'Observe', kind: 'reflection', prompt: 'What commands or invitations does Jesus give in this passage?' },
    { id: 'interpret', title: 'Interpret', kind: 'reflection', prompt: 'What does Jesus say about himself and about the kind of rest he gives?' },
    { id: 'reflect', title: 'Reflect', kind: 'reflection', prompt: 'What burdens are shaping the way you are approaching Christ today?' },
    { id: 'apply', title: 'Apply', kind: 'reflection', prompt: 'What is one concrete way you can respond to Jesus’ invitation today?' },
    { id: 'pray', title: 'Pray', kind: 'prayer', prompt: 'Respond to Christ in prayer.' },
  ],
};
