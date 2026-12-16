import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_NAME } from '../dist/index.js';

test('domain package exposes its stable project identity', () => {
  assert.equal(PROJECT_NAME, "Musician's Notebook");
});
