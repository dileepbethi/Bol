// Run: npm test   (uses Node's built-in test runner: no extra packages, zero cost)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMemoriesFromSpeech as parse, toISODate, addDays } from '../src/utils/parser.js';

const one = (s) => {
  const r = parse(s, 'mixed');
  assert.equal(r.length, 1, `expected 1 card for: ${s}`);
  return r[0];
};
const nextWeekday = (idx) => {
  const now = new Date();
  let diff = (idx - now.getDay() + 7) % 7;
  if (diff === 0) diff = 7;
  return toISODate(addDays(now, diff));
};
const tomorrow = () => toISODate(addDays(new Date(), 1));

test('duration is not money', () => {
  const m = one('I walked for 2 hours 30 minutes');
  assert.equal(m.amount, null);
  assert.equal(m.category, 'Daily Activities');
});
test('Tenglish "8 ki" is a time, not an amount', () => {
  const m = one('Repu morning 8 ki doctor appointment undi');
  assert.equal(m.amount, null);
  assert.equal(m.category, 'Tasks & Reminders');
  assert.equal(m.eventDate, tomorrow());
  assert.equal(m.eventTime, '8:00 Morning');
});
test('a.m. does not split the sentence', () => {
  const m = one('Meeting at 8 a.m. tomorrow');
  assert.equal(m.category, 'Tasks & Reminders');
  assert.equal(m.eventTime, '8 AM');
  assert.equal(m.eventDate, tomorrow());
});
test('past meeting is not a pending task', () => {
  const m = one('I had a meeting with the client today');
  assert.notEqual(m.category, 'Tasks & Reminders');
  assert.equal(m.needsReview, true);
});
test('future intent becomes a flagged task', () => {
  const m = one('I plan to go to the gym tomorrow');
  assert.equal(m.category, 'Tasks & Reminders');
  assert.equal(m.needsReview, true);
});
test('weekday names resolve to the next such day', () => {
  assert.equal(one('I have a meeting on Friday').eventDate, nextWeekday(5));
  assert.equal(one('శుక్రవారం డాక్టర్ అపాయింట్మెంట్ ఉంది').eventDate, nextWeekday(5));
});
test('"rep" inside a word is not "tomorrow"', () => {
  const m = one('I met the sales rep today');
  assert.equal(m.eventDate, toISODate(new Date()));
  assert.equal(m.category, 'Daily Activities');
});
test('Telugu words match whole words only', () => {
  assert.equal(one('ఈరోజు పార్టీ కి వెళ్ళాను').category, 'Daily Activities'); // not Food (టీ inside పార్టీ)
  assert.notEqual(one('మేము కూర్చున్నాము').category, 'Food & Meals'); // not Food (కూర inside కూర్చున్నాము)
});
test('meal type is never guessed from the clock', () => {
  const m = one('I had two idlis');
  assert.equal(m.category, 'Food & Meals');
  assert.equal(m.mealType, '');
  assert.equal(m.eventTime, '');
});
test('Telugu hour + period', () => {
  const m = one('రేపు ఉదయం 8 గంటలకు డాక్టర్ అపాయింట్మెంట్ ఉంది');
  assert.equal(m.eventTime, '8:00 Morning');
  assert.equal(m.eventDate, tomorrow());
});
test('plain money, ideas, bills still work', () => {
  assert.equal(one('I spent 100 rupees on groceries').amount, 100);
  assert.equal(one('I have an idea for a new startup').category, 'Personal Ideas');
  assert.equal(one('Tomorrow I need to pay my electricity bill').category, 'Tasks & Reminders');
});
