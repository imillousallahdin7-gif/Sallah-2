/**
 * Build-time static catalog generator (no admin credentials required).
 * Queries active Firestore documents via the Firestore REST :runQuery endpoint and writes src/data/catalog.json.
 * Usage: npx tsx scripts/build-catalog.ts
 */
import fs from 'node:fs';
import path from 'node:path';

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val && val.timestampValue) return Date.parse(val.timestampValue);
  if ('arrayValue' in val) return (val.arrayValue?.values ?? []).map(decodeValue);
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields ?? {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeDocument(doc: { name: string; fields?: Record<string, FirestoreValue> }): Record<string, unknown> {
  const id = doc.name.split('/').pop() ?? '';
  const out: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeValue(v);
  }
  return out;
}

async function run() {
  const rootDir = process.cwd();
  const configPath = path.join(rootDir, 'firebase-applet-config.json');
  const outPath = path.join(rootDir, 'src', 'data', 'catalog.json');

  if (!fs.existsSync(configPath)) {
    console.warn('firebase-applet-config.json not found — keeping existing src/data/catalog.json');
    return;
  }

  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
    projectId: string;
    firestoreDatabaseId?: string;
    apiKey: string;
  };

  const databaseId = config.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/${encodeURIComponent(databaseId)}/documents`;

  const fetchActiveCollection = async (col: string, maxRows: number) => {
    const res = await fetch(`${baseUrl}:runQuery?key=${encodeURIComponent(config.apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: col }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'active' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: maxRows,
        },
      }),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      document?: { name: string; fields?: Record<string, FirestoreValue> };
    }>;
    return rows
      .filter((r): r is { document: { name: string; fields?: Record<string, FirestoreValue> } } =>
        Boolean(r.document),
      )
      .map((r) => decodeDocument(r.document));
  };

  const fetchDoc = async (col: string, id: string) => {
    const res = await fetch(`${baseUrl}/${col}/${id}?key=${encodeURIComponent(config.apiKey)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { name: string; fields?: Record<string, FirestoreValue> };
    return decodeDocument(json);
  };

  const [rawCategories, rawProducts, rawSettings] = await Promise.all([
    fetchActiveCollection('categories', 50),
    fetchActiveCollection('products', 200),
    fetchDoc('settings', 'main'),
  ]);

  const categories = rawCategories.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
  const products = rawProducts.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));

  if (categories.length === 0 && products.length === 0 && !rawSettings) {
    console.log('Firestore catalog is currently empty — keeping existing demo catalog.json.');
    return;
  }

  const existing = fs.existsSync(outPath)
    ? (JSON.parse(fs.readFileSync(outPath, 'utf-8')) as Record<string, unknown>)
    : {};

  const snapshot = {
    categories: categories.length > 0 ? categories : existing.categories ?? [],
    products: products.length > 0 ? products : existing.products ?? [],
    settings: rawSettings ?? existing.settings ?? {},
    generatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf-8');
  console.log(`Wrote ${products.length} products and ${categories.length} categories to src/data/catalog.json`);
}

run().catch((err) => {
  console.error('build-catalog failed:', err);
  process.exitCode = 1;
});
