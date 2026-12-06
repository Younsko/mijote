const ALLERGEN_MAP = {
  'en:gluten': 'Gluten',
  'en:milk': 'Lait / lactose',
  'en:eggs': 'Œufs',
  'en:nuts': 'Fruits à coque',
  'en:peanuts': 'Arachides',
  'en:soybeans': 'Soja',
  'en:fish': 'Poisson',
  'en:crustaceans': 'Crustacés',
  'en:mustard': 'Moutarde',
  'en:sesame-seeds': 'Sésame',
  'en:celery': 'Céleri',
};

function parseQuantity(rawQty) {
  if (!rawQty || typeof rawQty !== 'string') return { size: undefined, unit: undefined };
  const match = rawQty.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b/i);
  if (!match) return { size: undefined, unit: undefined };
  let num = Number(match[1].replace(',', '.'));
  let unit = match[2].toLowerCase();
  if (unit === 'cl') {
    num = num * 10;
    unit = 'ml';
  } else if (unit === 'l') {
    unit = 'L';
  }
  return { size: num, unit };
}

export function normalizeOpenFoodFactsProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = (raw.product_name_fr || raw.product_name || '').trim();
  if (!name) return null;

  const brand = typeof raw.brands === 'string' && raw.brands.trim()
    ? raw.brands.split(',')[0].trim()
    : undefined;

  const { size, unit } = parseQuantity(raw.quantity);
  const allergens = Array.isArray(raw.allergens_tags)
    ? Array.from(
        new Set(
          raw.allergens_tags
            .map((tag) => ALLERGEN_MAP[tag] || null)
            .filter(Boolean),
        ),
      ).map((algName) => ({ name: algName, certainty: 'confirmed' }))
    : [];

  return {
    code: String(raw.code || ''),
    name,
    brand,
    reference: raw.code ? `EAN ${raw.code}` : undefined,
    packageSize: size,
    packageUnit: unit,
    quantityLabel: raw.quantity || undefined,
    allergens,
    source: 'verified_catalog',
  };
}

export async function searchOpenFoodFacts(query) {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 2) return [];

  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms', trimmed);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', '6');
  url.searchParams.set('lc', 'fr');
  url.searchParams.set(
    'fields',
    'code,product_name,product_name_fr,brands,quantity,allergens_tags',
  );

  const response = await fetch(url.toString(), {
    headers: {
      'User-Agent': 'MijoteApp/1.0 (https://mijote.local)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Open Food Facts HTTP ${response.status}`);
  }

  const data = await response.json();
  const products = Array.isArray(data?.products) ? data.products : [];
  return products
    .map(normalizeOpenFoodFactsProduct)
    .filter(Boolean)
    .slice(0, 5);
}
