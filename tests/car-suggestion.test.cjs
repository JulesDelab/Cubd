const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareCarSuggestion } = require('../src/lib/car-suggestion-draft.ts');

const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const draft = () => ({ userId, manufacturer: '  BMW  ', model: ' M3 ', year: ' 2024 ',
  trim: ' Competition ', notes: ' G80 generation ' });

test('suggestion payload trims fields and lets the database set pending status', () => {
  assert.deepEqual(prepareCarSuggestion(draft()), {
    user_id: userId, manufacturer: 'BMW', model: 'M3', year: 2024,
    trim: 'Competition', notes: 'G80 generation',
  });
  assert.equal(Object.hasOwn(prepareCarSuggestion(draft()), 'status'), false);
});

test('optional suggestion details become null when omitted', () => {
  assert.deepEqual(prepareCarSuggestion({ ...draft(), year: ' ', trim: '', notes: '  ' }), {
    user_id: userId, manufacturer: 'BMW', model: 'M3', year: null, trim: null, notes: null,
  });
});

test('suggestion requires an authenticated user, manufacturer, model and valid year', () => {
  assert.throws(() => prepareCarSuggestion({ ...draft(), userId: '' }), /Sign in/);
  assert.throws(() => prepareCarSuggestion({ ...draft(), manufacturer: '  ' }), /manufacturer/);
  assert.throws(() => prepareCarSuggestion({ ...draft(), model: '  ' }), /model/);
  for (const year of ['202A', '24', '0000', '1885', '10000']) {
    assert.throws(() => prepareCarSuggestion({ ...draft(), year }), /four-digit model year/);
  }
});
