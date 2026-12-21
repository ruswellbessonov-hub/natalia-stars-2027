import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {findCities} from '../dist/city-search.js';

const cities = JSON.parse(await readFile(new URL('../dist/cities.json', import.meta.url), 'utf8'));
globalThis.fetch = async url => new Response(await readFile(url));
const cases = [
  ['Ереван', 'AM'], ['Баку', 'AZ'], ['Гомель', 'BY'], ['Гомель, Беларусь', 'BY'],
  ['Gomel', 'BY'], ['Homel', 'BY'], ['Таллин', 'EE'], ['Тбилиси', 'GE'],
  ['Алма-Ата', 'KZ'], ['Астана', 'KZ'], ['Фрунзе', 'KG'], ['Рига', 'LV'],
  ['Вильнюс', 'LT'], ['Кишинёв', 'MD'], ['Кишинев', 'MD'], ['Москва', 'RU'],
  ['Йошкар-Ола', 'RU'], ['Ленинград', 'RU'], ['Душанбе', 'TJ'], ['Ашхабад', 'TM'],
  ['Київ', 'UA'], ['Киев', 'UA'], ['Ташкент', 'UZ'], ['Лондон', 'GB'],
];
const manifest = JSON.parse(await readFile(new URL('../dist/places-v1/manifest.json', import.meta.url), 'utf8'));
assert.equal(Object.keys(manifest.counts).length, 15);
assert.ok(Object.values(manifest.counts).reduce((sum, count) => sum + count, 0) > 300000);
for (const [name, code] of cases) {
  const result = await findCities(name, cities);
  assert.ok(result.complete, `Catalog unavailable for ${name}`);
  const first = result.cities[0];
  assert.equal(first?.country, code, `${name}: ${JSON.stringify(result.cities)}`);
  assert.doesNotThrow(() => new Intl.DateTimeFormat('ru', {timeZone: first.tz}));
  if (code === 'BY') {
    assert.equal(first.name, 'Гомель');
    assert.equal(first.tz, 'Europe/Minsk');
  }
  console.log(`${name} → ${first.name} (${first.country}) ${first.tz}`);
}
