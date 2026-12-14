import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../data/seed';
import { searchSandboxRecords } from './globalSearch';

test('globalSearch returns empty array for blank or whitespace query', () => {
  assert.deepEqual(searchSandboxRecords(seedData, ''), []);
  assert.deepEqual(searchSandboxRecords(seedData, '   '), []);
});

test('globalSearch matches Cedar Court to owner, property, and vacant unit in exact Lesson 10 order', () => {
  const results = searchSandboxRecords(seedData, 'Cedar Court');
  assert.equal(results.length, 3);
  assert.equal(results[0].entityType, 'rental-owners');
  assert.equal(results[0].title, 'Packet Test Owner [TRAINING]');
  assert.equal(results[0].subtitle, 'Rental Owner');

  assert.equal(results[1].entityType, 'properties');
  assert.equal(results[1].title, 'Cedar Court [TRAINING]');
  assert.equal(results[1].quickLinks[0]?.label, '1 unit');

  assert.equal(results[2].entityType, 'units');
  assert.equal(results[2].title, 'Cedar Court [TRAINING] - 1');
  assert.match(results[2].subtitle, /^Vacant/);
});

test('globalSearch filters strictly by category', () => {
  const onlyProps = searchSandboxRecords(seedData, 'Cedar Court', 'properties');
  assert.equal(onlyProps.length, 1);
  assert.equal(onlyProps[0].entityType, 'properties');
  assert.equal(onlyProps[0].title, 'Cedar Court [TRAINING]');

  const onlyUnits = searchSandboxRecords(seedData, 'Cedar Court', 'units');
  assert.equal(onlyUnits.length, 1);
  assert.equal(onlyUnits[0].entityType, 'units');

  const onlyOwners = searchSandboxRecords(seedData, 'Cedar Court', 'rental-owners');
  assert.equal(onlyOwners.length, 1);
  assert.equal(onlyOwners[0].entityType, 'rental-owners');
});

test('globalSearch surfaces TRAINING-05 and Sandbox Training Five resident and linked unit/property', () => {
  const byUnit = searchSandboxRecords(seedData, 'TRAINING-05');
  assert.ok(byUnit.some((r) => r.entityType === 'properties' && r.title === 'Sample property'));
  assert.ok(byUnit.some((r) => r.entityType === 'units' && r.title === 'Sample property - TRAINING-05'));
  assert.ok(byUnit.some((r) => r.entityType === 'tenants' && r.title === 'Practice tenant'));

  const byAlias = searchSandboxRecords(seedData, 'Sandbox Training Five');
  assert.ok(byAlias.some((r) => r.entityType === 'units' && r.title === 'Sample property - TRAINING-05'));
  assert.ok(byAlias.some((r) => r.entityType === 'tenants' && r.title === 'Practice tenant'));
});

test('globalSearch returns empty results for Lesson 10 no-match query', () => {
  const results = searchSandboxRecords(seedData, 'no-match-training-qxz917');
  assert.equal(results.length, 0);
});
