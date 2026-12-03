// Tool 1 — store & spec search.
//
// Looks a part up across the five stores named in the competition brief:
// the two Jordanian suppliers (Mikroelektron, Waslleh) are queried live,
// and the global marketplaces (Temu, Alibaba, Amazon) block automated
// access, so they get a clearly labelled JOD estimate plus a search link.
//
// The live adapters try the public, read-only endpoints that common shop
// platforms expose (WooCommerce Store API, Shopify search suggestions) and
// fall back to schema.org Product data embedded in the search page. Every
// request has a short timeout; on any failure the tool returns an estimate
// and says so, so a slow store never blocks the agent.

import { STORE_META, round } from '../src/lib/planner.ts';
import type { StoreName, StoreOffer } from '../src/types.ts';

export const LIVE_STORES: StoreName[] = ['mikroelectron', 'waslleh'];
export const DEFAULT_AGENT_STORES: StoreName[] = ['mikroelectron', 'waslleh', 'temu', 'alibaba', 'amazon'];

const LIVE_HOSTS: Partial<Record<StoreName, string>> = {
  mikroelectron: 'https://mikroelectron.com',
  waslleh: 'https://waslleh.com',
};

const USER_AGENT = 'AlbayraqQuoteAgent/1.0 (+https://albayraq-robotics-studio.onrender.com)';
const REQUEST_TIMEOUT_MS = Number(process.env.STORE_TIMEOUT_MS ?? 4500);
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const LIVE_ENABLED = process.env.LIVE_STORE_SEARCH !== 'off';

export interface LiveHit {
  title: string;
  price_jod: number;
  url: string;
  in_stock: boolean | null;
  method: 'woocommerce' | 'shopify' | 'jsonld' | 'html';
}

export interface SearchResult {
  query: string;
  offers: StoreOffer[];
  live_hits: number;
  errors: string[];
}

const cache = new Map<string, { at: number; hits: LiveHit[] }>();

async function fetchWithTimeout(url: string, accept: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: accept, 'Accept-Language': 'en,ar;q=0.8' },
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timer);
  }
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function tryWooCommerce(host: string, query: string): Promise<LiveHit[]> {
  const url = `${host}/wp-json/wc/store/v1/products?search=${encodeURIComponent(query)}&per_page=8`;
  const res = await fetchWithTimeout(url, 'application/json');
  if (!res.ok) throw new Error(`woocommerce ${res.status}`);
  const data = (await res.json()) as Array<Record<string, any>>;
  if (!Array.isArray(data)) throw new Error('woocommerce: not a list');
  return data
    .map((p) => {
      const minor = Number(p?.prices?.currency_minor_unit ?? 2);
      const raw = toNumber(p?.prices?.price);
      const currency = String(p?.prices?.currency_code ?? 'JOD').toUpperCase();
      if (raw === null) return null;
      let price = raw / 10 ** minor;
      if (currency === 'USD') price *= 0.709;
      return {
        title: String(p?.name ?? '').replace(/<[^>]+>/g, ''),
        price_jod: round(price, 2),
        url: String(p?.permalink ?? host),
        in_stock: typeof p?.is_in_stock === 'boolean' ? p.is_in_stock : null,
        method: 'woocommerce' as const,
      };
    })
    .filter(Boolean) as LiveHit[];
}

async function tryShopify(host: string, query: string): Promise<LiveHit[]> {
  const url = `${host}/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=8`;
  const res = await fetchWithTimeout(url, 'application/json');
  if (!res.ok) throw new Error(`shopify ${res.status}`);
  const data = (await res.json()) as Record<string, any>;
  const products = data?.resources?.results?.products;
  if (!Array.isArray(products)) throw new Error('shopify: no products');
  return products
    .map((p: Record<string, any>) => {
      const price = toNumber(p?.price);
      if (price === null) return null;
      const href = String(p?.url ?? '');
      return {
        title: String(p?.title ?? ''),
        price_jod: round(price, 2),
        url: href.startsWith('http') ? href : `${host}${href}`,
        in_stock: typeof p?.available === 'boolean' ? p.available : null,
        method: 'shopify' as const,
      };
    })
    .filter(Boolean) as LiveHit[];
}

function collectJsonLdProducts(node: unknown, out: Array<Record<string, any>>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((n) => collectJsonLdProducts(n, out));
    return;
  }
  const obj = node as Record<string, any>;
  const type = obj['@type'];
  if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) out.push(obj);
  for (const key of ['@graph', 'itemListElement', 'item', 'mainEntity']) {
    if (obj[key]) collectJsonLdProducts(obj[key], out);
  }
}

const decodeEntities = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .trim();

/**
 * Read the standard WooCommerce product grid from a public search page:
 * <li class="product ... instock|outofstock"> with a title, a link and
 * <span class="woocommerce-Price-amount">. The last amount in a card is the
 * current price (sale price comes after the struck-through one).
 */
export function parseWooListing(html: string, host: string): LiveHit[] {
  const hits: LiveHit[] = [];
  const parts = html.split(/<li[^>]+class="([^"]*\bproduct\b[^"]*)"/i);
  // split with a capture group gives [before, class1, body1, class2, body2, ...]
  for (let p = 1; p + 1 < parts.length; p += 2) {
    const classAttr = parts[p];
    const card = parts[p + 1].split(/<\/li>/i)[0];
    const title =
      card.match(/class="[^"]*woocommerce-loop-product__title[^"]*"[^>]*>([\s\S]*?)<\/h\d>/i)?.[1] ??
      card.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i)?.[1];
    const href = card.match(/href="([^"]+)"/i)?.[1];
    const amounts = [...card.matchAll(/woocommerce-Price-amount[^>]*>(?:<bdi>([\s\S]*?)<\/bdi>|([\s\S]*?)<\/span>)/gi)]
      .map((m) => toNumber(decodeEntities(m[1] ?? m[2] ?? '').replace(/,/g, '')))
      .filter((n): n is number => n !== null);
    if (!title || !amounts.length) continue;
    hits.push({
      title: decodeEntities(title),
      price_jod: round(amounts[amounts.length - 1], 2),
      url: href ? (href.startsWith('http') ? href : `${host}${href}`) : host,
      in_stock: /outofstock/i.test(classAttr) ? false : /instock/i.test(classAttr) ? true : null,
      method: 'html',
    });
  }
  return hits;
}

/** Single product page (search sometimes redirects straight to it). */
function parseWooSingle(html: string, url: string): LiveHit[] {
  const title = html.match(/<h1[^>]*class="[^"]*product_title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const summary = html.split(/class="[^"]*\bsummary\b/i)[1] ?? '';
  const amounts = [...summary.slice(0, 4000).matchAll(/woocommerce-Price-amount[^>]*>(?:<bdi>([\s\S]*?)<\/bdi>|([\s\S]*?)<\/span>)/gi)]
    .map((m) => toNumber(decodeEntities(m[1] ?? m[2] ?? '').replace(/,/g, '')))
    .filter((n): n is number => n !== null);
  if (!title || !amounts.length) return [];
  return [{
    title: decodeEntities(title),
    price_jod: round(amounts[amounts.length - 1], 2),
    url,
    in_stock: /class="[^"]*stock out-of-stock/i.test(html) ? false : /class="[^"]*stock in-stock/i.test(html) ? true : null,
    method: 'html',
  }];
}

async function tryJsonLd(host: string, searchUrl: string): Promise<LiveHit[]> {
  const res = await fetchWithTimeout(searchUrl, 'text/html');
  if (!res.ok) throw new Error(`html ${res.status}`);
  const html = await res.text();
  const listing = parseWooListing(html, host);
  if (listing.length) return listing;
  const single = parseWooSingle(html, res.url || searchUrl);
  if (single.length) return single;
  const products: Array<Record<string, any>> = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      collectJsonLdProducts(JSON.parse(m[1].trim()), products);
    } catch {
      // ignore malformed blocks
    }
  }
  const hits: LiveHit[] = [];
  for (const p of products) {
    const offer = Array.isArray(p.offers) ? p.offers[0] : p.offers;
    const price = toNumber(offer?.price ?? offer?.lowPrice);
    if (price === null) continue;
    const currency = String(offer?.priceCurrency ?? 'JOD').toUpperCase();
    const availability = String(offer?.availability ?? '');
    hits.push({
      title: String(p.name ?? ''),
      price_jod: round(currency === 'USD' ? price * 0.709 : price, 2),
      url: String(p.url ?? offer?.url ?? searchUrl).startsWith('http') ? String(p.url ?? offer?.url) : `${host}${p.url ?? ''}`,
      in_stock: availability ? /InStock|LimitedAvailability/i.test(availability) : null,
      method: 'jsonld',
    });
  }
  if (!hits.length) throw new Error('html: no products found on the search page');
  return hits;
}

/** Query one live store. Returns hits whose titles mention the model or name tokens. */
export async function searchLiveStore(
  store: StoreName,
  query: string,
  mustMatch: string[],
): Promise<{ hits: LiveHit[]; error: string | null }> {
  const host = LIVE_HOSTS[store];
  if (!host || !LIVE_ENABLED) return { hits: [], error: LIVE_ENABLED ? 'not a live store' : 'live search disabled' };
  const key = `${store}::${query.toLowerCase()}`;
  const cached = cache.get(key);
  let hits: LiveHit[] | null = cached && Date.now() - cached.at < CACHE_TTL_MS ? cached.hits : null;
  const errors: string[] = [];

  if (!hits) {
    const searchUrl = `${STORE_META[store].url}${encodeURIComponent(query)}`;
    const attempts: Array<() => Promise<LiveHit[]>> = [
      () => tryWooCommerce(host, query),
      () => tryShopify(host, query),
      () => tryJsonLd(host, searchUrl),
    ];
    for (const attempt of attempts) {
      try {
        const found = await attempt();
        hits = found;
        break;
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
    if (hits) cache.set(key, { at: Date.now(), hits });
  }

  if (!hits) return { hits: [], error: errors.join('; ') || 'no response' };
  const needles = mustMatch.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, '')).filter((n) => n.length >= 3);
  const relevant = hits.filter((h) => {
    const title = h.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    return needles.length === 0 || needles.some((n) => title.includes(n));
  });
  return { hits: relevant, error: relevant.length ? null : 'no matching product' };
}

function estimateOffer(store: StoreName, catalogPriceJod: number, query: string, reason: string): StoreOffer {
  const meta = STORE_META[store];
  return {
    store,
    label: meta.label,
    price_jod: Math.max(0.35, round(catalogPriceJod * meta.factor, 2)).toFixed(2),
    product_url: `${meta.url}${encodeURIComponent(query)}`,
    availability: 'unknown',
    is_estimate: true,
    note: reason,
  };
}

// Real manufacturer part numbers worth searching by model; everything else
// (catalog keys like "2S-2200" or "CHASSIS-2WD") is searched by its name.
const REAL_MODELS = /^(L298N|TB6612FNG|DRV8833|BTS7960|MDD10A|HC-SR04|VL53L0X|TF-LUNA|RPLIDAR-A1|TCRT5000|QTR-8RC|MPU6050|MPU9250|BNO085|ESP32-CAM|HC-05|NRF24L01|PCA9685|SG90|MG90S|MG996R|DS3218|ST3215|LM2596|MP1584|T200)/i;

export function searchQuery(part: { name: string; model: string }): string {
  const m = part.model.match(REAL_MODELS);
  if (m) return m[1].toUpperCase();
  return part.name.replace(/[()×]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Tool 1 entry point: price one part across the selected stores.
 * Live offers come first when found; every other store gets a labelled estimate.
 */
export async function searchPart(
  part: { name: string; model: string; manufacturer: string; priceJod: number },
  stores: StoreName[] = DEFAULT_AGENT_STORES,
): Promise<SearchResult> {
  const query = searchQuery(part);
  const mustMatch = [part.model.split('-')[0], ...part.name.split(/\s+/).filter((w) => /\d|[A-Z]{2,}/.test(w))];
  const errors: string[] = [];
  let liveHits = 0;

  const offers = await Promise.all(
    stores.map(async (store): Promise<StoreOffer> => {
      if (!LIVE_STORES.includes(store)) {
        return estimateOffer(store, part.priceJod, query, 'Estimate: this marketplace blocks automated price lookup. Open the link to confirm.');
      }
      const { hits, error } = await searchLiveStore(store, query, mustMatch);
      if (!hits.length) {
        if (error) errors.push(`${STORE_META[store].label}: ${error}`);
        return estimateOffer(store, part.priceJod, query, `Estimate: live lookup returned no match (${error ?? 'no data'}).`);
      }
      liveHits += 1;
      const best = hits
        .slice()
        .sort((a, b) => Number(b.in_stock !== false) - Number(a.in_stock !== false) || a.price_jod - b.price_jod)[0];
      return {
        store,
        label: STORE_META[store].label,
        price_jod: best.price_jod.toFixed(2),
        product_url: best.url,
        availability: best.in_stock === null ? 'unknown' : best.in_stock ? 'in_stock' : 'out_of_stock',
        is_estimate: false,
        note: `Live price from ${STORE_META[store].label} (${best.method}): "${best.title.slice(0, 80)}"`,
      };
    }),
  );

  return { query, offers, live_hits: liveHits, errors };
}

/**
 * Choose the offer the agent should quote for a shop in Jordan:
 * 1. cheapest live offer that is in stock at a local store,
 * 2. cheapest live offer with unknown stock,
 * 3. cheapest local-store estimate (no import wait),
 * 4. cheapest global estimate (cheaper, but weeks of shipping).
 * Global offers always stay visible as alternatives on the approval screen.
 */
export function pickOffer(offers: StoreOffer[]): StoreOffer | null {
  const byPrice = (a: StoreOffer, b: StoreOffer) => Number(a.price_jod) - Number(b.price_jod);
  const tiers = [
    offers.filter((o) => !o.is_estimate && o.availability === 'in_stock'),
    offers.filter((o) => !o.is_estimate && o.availability === 'unknown'),
    offers.filter((o) => o.is_estimate && LIVE_STORES.includes(o.store)),
    offers.filter((o) => o.is_estimate),
  ];
  for (const tier of tiers) {
    if (tier.length) return tier.slice().sort(byPrice)[0];
  }
  return null;
}

/** Diagnostic: what a store's public search page looks like from the server. */
export async function probeStore(store: StoreName, query: string) {
  const url = `${STORE_META[store].url}${encodeURIComponent(query)}`;
  try {
    const res = await fetchWithTimeout(url, 'text/html');
    const html = await res.text();
    const count = (re: RegExp) => (html.match(re) ?? []).length;
    return {
      url,
      status: res.status,
      final_url: res.url,
      bytes: html.length,
      title: html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim().slice(0, 120) ?? null,
      generator: html.match(/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i)?.[1] ?? null,
      markers: {
        woocommerce: count(/woocommerce/gi),
        shopify: count(/shopify/gi),
        salla: count(/salla/gi),
        zid: count(/zid\.sa|zidship/gi),
        magento: count(/magento|mage\//gi),
        opencart: count(/route=product|opencart/gi),
        prestashop: count(/prestashop/gi),
        jsonld: count(/application\/ld\+json/gi),
        price_words: count(/price/gi),
        cloudflare: count(/cf-chl|cloudflare|challenge-platform/gi),
      },
      class_sample: [...new Set((html.match(/class="([^"]*(?:product|price)[^"]*)"/gi) ?? []).slice(0, 25))].slice(0, 15),
    };
  } catch (err) {
    return { url, error: err instanceof Error ? err.message : String(err) };
  }
}
