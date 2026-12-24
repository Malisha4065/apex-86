import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARS } from '../src/car/cars.js';
import { createStore } from '../src/game/store.js';
import { FIELD, createRace } from '../src/race/race.js';
import { CIRCUITS } from '../src/tracks/circuits.js';
import { brands } from './helpers.mjs';

const lists = { cars: { a: {}, b: {} }, circuits: { x: {}, y: {} }, levels: { easy: 1, normal: 1 } };
function fakeStorage(kept = {}) {
  return { kept, getItem: (key) => kept[key] ?? null, setItem(key, value) { kept[key] = value; }, removeItem(key) { delete kept[key]; } };
}

test('best laps are kept apart for each car on each circuit', () => {
  const store = createStore(fakeStorage(), lists);
  store.keepBest('x', 'a', 91.5);
  store.keepBest('x', 'b', 90.25);
  assert.deepEqual([store.best('x', 'a'), store.best('x', 'b'), store.best('y', 'a')], [91.5, 90.25, null]);
});

test('the choice of car and circuit is remembered', () => {
  const storage = fakeStorage();
  assert.deepEqual(createStore(storage, lists).choice(), { car: 'a', circuit: 'x' });
  createStore(storage, lists).keepChoice({ car: 'b', circuit: 'y' });
  assert.deepEqual(createStore(storage, lists).choice(), { car: 'b', circuit: 'y' });
});

test('saved choices that are broken or gone fall back to the usual ones', () => {
  for (const text of ['{"car":"gone","circuit":"toString"}', 'not json', 'null']) {
    const store = createStore(fakeStorage({ 'apex-86.choice': text, 'apex-86.level': 'gone', 'apex-86.volume': text }), lists);
    assert.deepEqual(store.choice(), { car: 'a', circuit: 'x' });
    assert.equal(store.level(), 'normal');
    assert.deepEqual(store.volumes(), { music: 0.7, effects: 0.8 });
  }
});

test('a best lap from before cars could be chosen moves to the K3', () => {
  const storage = fakeStorage({ 'apex-86.best.brands-hatch': '93.21' });
  assert.equal(createStore(storage, lists).best('brands-hatch', 'kessler-k3'), 93.21);
  assert.deepEqual(Object.keys(storage.kept), ['apex-86.best.brands-hatch.kessler-k3']);
});

test('the game still works when nothing can be saved', () => {
  const refuse = () => { throw new Error('blocked'); };
  for (const storage of [null, { getItem: refuse, setItem: refuse, removeItem: refuse }]) {
    const store = createStore(storage, lists);
    store.keepChoice({ car: 'b', circuit: 'y' });
    store.keepBest('x', 'a', 90);
    assert.deepEqual([store.choice().car, store.best('x', 'a'), store.level()], ['a', null, 'normal']);
  }
});

test('the lists of cars, circuits and drivers agree with each other', () => {
  for (const [id, { name, length }] of Object.entries(CIRCUITS)) {
    const data = JSON.parse(readFileSync(new URL(`../src/tracks/${id}.json`, import.meta.url), 'utf8'));
    assert.deepEqual([data.id, data.name, data.length], [id, name, length]);
  }
  for (const { name, car } of FIELD) assert.ok(CARS[car], `${name} has no car`);
  for (const id of Object.keys(CARS)) assert.ok(FIELD.some((who) => who.car === id), `nobody races the ${id}`);
});

test('you race the car you chose, and the others race their own', () => {
  CARS.test = { ...CARS['kessler-k3'], handling: { ...CARS['kessler-k3'].handling, topSpeed: 50 } };
  const race = createRace(brands, { car: 'test' });
  delete CARS.test;
  assert.equal(race.player.car.setup.topSpeed, 50);
  for (const e of race.entries) if (!e.player) assert.equal(e.car.setup, CARS[e.who.car].handling);
});
