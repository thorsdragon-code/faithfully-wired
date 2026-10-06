export type ScripturePassage = {
  reference: string;
  translation: string;
  sourceUrl: string;
  licenseUrl: string;
  verses: readonly { number: number; text: string }[];
};

export type PassageId = 'matthew-11-28-30-web';

// Public-domain World English Bible, verified against the publisher's text.
const passages: Record<PassageId, ScripturePassage> = {
  'matthew-11-28-30-web': {
    reference: 'Matthew 11:28–30',
    translation: 'World English Bible (WEB)',
    sourceUrl: 'https://ebible.org/engwebp/MAT11.htm',
    licenseUrl: 'https://worldenglish.bible/',
    verses: [
      { number: 28, text: '“Come to me, all you who labor and are heavily burdened, and I will give you rest.' },
      { number: 29, text: 'Take my yoke upon you and learn from me, for I am gentle and humble in heart; and you will find rest for your souls.' },
      { number: 30, text: 'For my yoke is easy, and my burden is light.”' },
    ],
  },
};

// Screens consume a passage, not the fixture; a later provider can replace this lookup.
export function getScripturePassage(id: PassageId): ScripturePassage {
  return passages[id];
}
