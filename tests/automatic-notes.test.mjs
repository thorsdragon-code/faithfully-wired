import assert from 'node:assert/strict';
import test from 'node:test';

import { automaticNotes } from '../src/features/church/audio/automatic-notes.ts';

test('silence, greetings, mic checks and repeated fragments do not produce draft notes', () => {
  for (const transcript of [
    '', '  \n', '…', 'Good morning, everyone! Thank you very much.',
    'Microphone check. Testing one two three. Can you hear me?',
    'Okay, okay, okay. Yes, yes, yes.', '15 seconds. 30 seconds. 45 seconds.',
    'The sign says that…', 'The final idea is that',
  ]) {
    assert.deepEqual(automaticNotes(transcript), []);
  }
});

test('notes preserve word order, line breaks, quoted speech, punctuation and negation verbatim', () => {
  const first = 'Dr. Rivera explained, “The café will not close at noon.”';
  const second = 'The  bicycle lane extends\nfor 1.5 miles across the bridge.';
  const third = 'Why did the organizers change their plan?';
  const transcript = '  ' + first + '\n\n' + second + '  ' + third + ' The last thought was cut short';
  assert.deepEqual(automaticNotes(transcript), [first, second, third]);
});

test('suppress repeated recognition results without substituting normalized text', () => {
  const first = 'The new path doesn’t cross the river.';
  const repeat = "THE  NEW PATH DOESN'T CROSS THE RIVER!";
  const distinct = 'The new path crosses the river.';
  assert.deepEqual(automaticNotes([first, repeat, distinct, first].join(' ')), [first, distinct]);
});

test('an immediate correction stays with the original statement', () => {
  const pair = 'The meeting was moved to Friday. That is not true.';
  const correction = 'The park is usually open. However, repairs will close the gates tomorrow.';
  assert.deepEqual(automaticNotes(pair + ' ' + correction), [pair, correction]);
});

test('short quoted passages retain their attribution and longer ones are skipped as a unit', () => {
  const quote = 'The guide said, “Please use the ramp. The central staircase is closed. Look for the side entrance.”';
  const long = 'The guide said, “' + 'The central staircase is closed. '.repeat(9) + 'Look for the side entrance.”';
  const next = 'The building reopens next spring.';
  assert.deepEqual(automaticNotes(quote + ' ' + long + ' ' + next), [quote, next]);
});

test('a short unpunctuated recording can stand alone, but long or incomplete thoughts are never clipped', () => {
  const short = 'Taking a quieter route can make the journey easier';
  const long = short.repeat(6);
  assert.deepEqual(automaticNotes(short), [short]);
  assert.deepEqual(automaticNotes(long), []);
  assert.deepEqual(automaticNotes(long + '. ' + short + '. ' + long), [short + '.']);
  assert.deepEqual(automaticNotes('The speaker explained “The hall is now open.'), []);
});

test('an explicit main point can outrank a less useful opening sentence', () => {
  const point = 'The main point is that shorter routes can still take longer.';
  const examples = Array.from({ length: 10 }, (_, i) => 'Example ' + i + ' compares different travel routes.');
  const transcript = ['A green bus arrived.', point, ...examples].join(' ');
  assert.equal(automaticNotes(transcript)[0], point);
});

test('a long synthetic talk produces a bounded deterministic selection in speaking order', () => {
  // Around 11,000 words, comparable to a 75-minute service. No audio or network needed.
  const lines = Array.from({ length: 900 }, (_, i) =>
    'At station ' + i + ', volunteers help visitors find a quieter route through the gallery.');
  const transcript = lines.join(' ');
  const notes = automaticNotes(transcript);
  assert.equal(notes.length, 6);
  assert.deepEqual(notes, automaticNotes(transcript));
  for (const [section, note] of notes.entries()) {
    assert.ok(lines.slice(section * 150, (section + 1) * 150).includes(note));
    assert.ok(note.length <= 220);
  }
});
