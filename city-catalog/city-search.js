const normalize = text => String(text ?? '').toLowerCase().normalize('NFD')
  .replace(/[^\p{L}\p{N}]/gu, '');
const alphabet = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i',
  й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
  т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'yi', є: 'ye',
  ґ: 'g', ў: 'u',
};
const transliterate = key => Array.from(key, letter => alphabet[letter] ?? letter).join('');
const countryNames = new Intl.DisplayNames(['ru'], {type: 'region'});
const shards = new Map();
const directory = new URL('./places-v1/', import.meta.url);

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Place data unavailable: ${response.status}`);
  return response.json();
}

let manifest;
function getManifest() {
  manifest ??= json(new URL('manifest.json', directory)).catch(error => {
    manifest = undefined;
    throw error;
  });
  return manifest;
}

function index(city, names) {
  const keys = [...new Set(names.map(normalize).filter(Boolean))];
  return {city, keys, latin: [...new Set(keys.map(transliterate))]};
}

const indexedBaselines = new WeakMap();
function baseline(cities) {
  if (!indexedBaselines.has(cities)) {
    indexedBaselines.set(cities, cities.map(city => index(city, [
      city.name, city.ascii, ...(city.aliases ?? '').split('|'),
    ])));
  }
  return indexedBaselines.get(cities);
}

function decode([id, name, ascii, country, region, lat, lon, tz, pop, aliases]) {
  const city = {id, name, ascii, country, region, lat, lon, tz, pop, zoneSource: 'GeoNames'};
  return index(city, [name, ascii, ...aliases]);
}

async function getShard(id, supported) {
  if (!supported.includes(id)) return [];
  if (!shards.has(id)) {
    // Keep repeated searches fast without accumulating every country file in memory.
    if (shards.size >= 6) shards.delete(shards.keys().next().value);
    shards.set(id, json(new URL(id + '.json', directory))
      .then(rows => rows.map(decode))
      .catch(error => {
        shards.delete(id);
        throw error;
      }));
  }
  return shards.get(id);
}

function rank(entry, query, latin) {
  if (entry.keys.includes(query)) return 0;
  if (latin && entry.latin.includes(latin)) return 1;
  if (entry.keys.some(key => key.startsWith(query))) return 2;
  if (latin && entry.latin.some(key => key.startsWith(latin))) return 3;
  if (!entry.city.id && entry.keys.some(key => key.includes(query))) return 4;
  if (!entry.city.id && latin && entry.latin.some(key => key.includes(latin))) return 5;
  return Infinity;
}

function samePlace(first, second) {
  const a = first.city;
  const b = second.city;
  if (a.country !== b.country || a.tz !== b.tz) return false;
  if (a.id && b.id) return a.id === b.id;
  return Math.abs(a.lat - b.lat) < 0.06 && Math.abs(a.lon - b.lon) < 0.09
    && first.latin.some(name => second.latin.includes(name));
}

function matches(entries, query, latin, location) {
  const matching = entries.map(entry => ({entry, score: rank(entry, query, latin)}))
    .filter(({entry, score}) => {
      if (!Number.isFinite(score)) return false;
      if (!location) return true;
      const {city} = entry;
      const region = normalize(`${city.region} ${countryNames.of(city.country)} ${city.country}`);
      return region.includes(location) || transliterate(region).includes(transliterate(location));
    });
  matching.sort((a, b) => a.score - b.score || b.entry.city.pop - a.entry.city.pop);
  const results = [];
  for (const {entry} of matching) {
    if (results.some(existing => samePlace(entry, existing))) continue;
    results.push(entry);
    if (results.length === 8) break;
  }
  return results.map(entry => entry.city);
}

export async function findCities(text, cities) {
  const [name, ...qualifiers] = text.split(',');
  const query = normalize(name);
  if (query.length < 2) return {cities: [], complete: true};
  const latin = transliterate(query);
  const location = normalize(qualifiers.join(' '));
  try {
    const {shards: supported} = await getManifest();
    const ids = [...new Set([query, latin].filter(key => key.length >= 2).map(key =>
      Array.from(key).slice(0, 2).map(char => char.codePointAt(0).toString(16)).join('-')))];
    const records = (await Promise.all(ids.map(id => getShard(id, supported)))).flat();
    return {cities: matches([...records, ...baseline(cities)], query, latin, location), complete: true};
  } catch {
    return {cities: matches(baseline(cities), query, latin, location), complete: false};
  }
}
