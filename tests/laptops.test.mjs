import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chooseStockSnapshot, isHeavierLaptop, saleState, stockSnapshotIsFresh, visibleProducts } from '../shop/laptops/laptops.mjs';
import { laptopSalePrice, laptopCheckoutUrl, saleEndsAt } from '../shop/laptops/laptops.mjs';
import { upcomingPickupSlots, pickupCheckoutUrl } from '../shop/laptops/pickup.mjs';

test('only released stock has public prices and checkout links', async () => {
  const { products } = JSON.parse(await readFile(new URL('../assets/laptops.json', import.meta.url)));
  assert.equal(products.length, 18);
  assert.equal(new Set(products.map(p => p.stockNumber)).size, 18);
  assert.equal(new Set(products.map(p => p.serial)).size, 18);
  assert.deepEqual(products.filter(p => p.archived).map(p => p.stockNumber), [32, 33, 34, 35, 36]);
  const displayed = visibleProducts(products);
  assert.deepEqual(displayed.map(p => p.stockNumber), [27, 28, 30, 31, 37, 39]);
  assert.deepEqual(visibleProducts(products, 'MSI').map(p => p.stockNumber), [30, 31, 37, 39]);
  assert.deepEqual(displayed.filter(isHeavierLaptop).map(p => p.stockNumber), [27, 28, 30]);
  const soldSnapshot = { schemaVersion: 1, products: { 'laptop-28': { remaining: 0, available: false } } };
  assert.ok(!visibleProducts(products, 'all', soldSnapshot).some(p => p.stockNumber === 28));
  const forSale = displayed;
  assert.deepEqual(forSale.map(p => p.stockNumber), [27, 28, 30, 31, 37, 39]);
  assert.deepEqual(forSale.map(p => p.priceInCents), [52500, 72500, 110000, 110000, 110000, 100000]);
  assert.equal(new Set(forSale.map(p => p.stripePaymentLinkId)).size, 6);
  for (const product of forSale) {
    assert.equal(product.runLimit, 1);
    assert.ok(product.condition);
    assert.match(product.paymentLink, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
    assert.equal(saleState(product, null).available, true);
    assert.equal(saleState(product, null).confirmed, false);
  }
  for (const product of products.filter(p => p.saleStatus !== 'available')) {
    assert.equal(product.priceInCents, null);
    assert.equal(product.paymentLink, undefined);
    assert.deepEqual(saleState(product, null), { label: 'Not yet for sale', available: false });
  }
});

test('sheet condition and battery reports are shown for offered units', async () => {
  const { products } = JSON.parse(await readFile(new URL('../assets/laptops.json', import.meta.url)));
  const forSale = visibleProducts(products).filter(p => p.saleStatus === 'available');
  assert.deepEqual(forSale.map(p => p.batteryDetails?.match(/Battery health: (\d+)%/)?.[1] ?? null), [null, '66', '93', '84', '86', '85']);
  assert.ok(forSale.filter(p => p.batteryDetails).every(p => p.batteryDetails.includes('Estimated')));
  assert.ok(products.every(p => !('batteryCapacityWh' in p) && !('batteryHealthPercent' in p)));
  assert.equal(forSale.find(p => p.stockNumber === 28).grade, 'A+');
  assert.match(products.find(p => p.stockNumber === 32).condition, /faint clicks when under load/i);
});

test('sold-out stock disables active checkout', () => {
  const product = {
    id: 'laptop-33', saleStatus: 'available', priceInCents: 110000, paymentLink: 'https://buy.stripe.com/example',
    stripePaymentLinkId: 'plink_example', stripePriceId: 'price_example', stripeProductId: 'prod_example'
  };
  const snapshot = { schemaVersion: 1, products: { 'laptop-33': { remaining: 0, available: false } } };
  assert.deepEqual(saleState(product, snapshot), { label: 'Sold out', available: false });
});

test('a newer Stripe check replaces a stale published stock count', () => {
  const catalog = [{ id: 'laptop-33', saleStatus: 'available', priceInCents: 110000,
    paymentLink: 'https://buy.stripe.com/example', stripePaymentLinkId: 'plink_example',
    stripePriceId: 'price_example', stripeProductId: 'prod_example' }];
  const published = { schemaVersion: 1, checkedAt: '2026-11-17T16:00:00Z', products: {
    'laptop-33': { remaining: 1, available: true }
  } };
  const stripe = { schemaVersion: 1, checkedAt: '2026-11-17T16:01:00Z', source: 'stripe', products: {
    'laptop-33': { remaining: 0, available: false }
  } };
  assert.equal(chooseStockSnapshot(published, stripe, catalog), stripe);
  assert.equal(saleState(catalog[0], stripe).label, 'Sold out');
  assert.equal(chooseStockSnapshot(stripe, published, catalog), stripe);
  assert.equal(chooseStockSnapshot(stripe, { ...stripe, products: {} }, catalog), stripe);
});

test('old stock never claims a laptop is available', () => {
  const product = { id: 'laptop-33', saleStatus: 'available', priceInCents: 110000,
    paymentLink: 'https://buy.stripe.com/example', stripePaymentLinkId: 'plink_example',
    stripePriceId: 'price_example', stripeProductId: 'prod_example' };
  const now = Date.parse('2026-11-17T22:00:00Z');
  const stock = { schemaVersion: 1, checkedAt: '2026-11-17T21:59:30Z', products: {
    'laptop-33': { remaining: 1, available: true }
  } };
  assert.equal(stockSnapshotIsFresh(stock, now), true);
  assert.equal(saleState(product, stock, now).confirmed, true);
  const old = { ...stock, checkedAt: '2026-11-17T21:50:00Z' };
  assert.equal(stockSnapshotIsFresh(old, now), false);
  assert.deepEqual(saleState(product, old, now), {
    label: 'Check availability in Stripe', available: true, confirmed: false, link: 'https://buy.stripe.com/example'
  });
  assert.equal(saleState(product, null, now).confirmed, false);
});

test('pickup slots begin November 19 and require 24 hours of lead time', () => {
  assert.equal(upcomingPickupSlots(new Date('2026-11-16T18:00:00Z'))[0].value, '20261119');
  assert.equal(upcomingPickupSlots(new Date('2026-11-24T02:00:00Z'))[0].value, '20261124');
  assert.equal(upcomingPickupSlots(new Date('2026-11-24T02:01:00Z'))[0].value, '20261201');
  assert.ok(upcomingPickupSlots(new Date('2026-11-16T18:00:00Z')).every(slot => slot.value !== '20261126'));
});

test('selected pickup date is carried into the Stripe checkout reference', () => {
  const now = new Date('2026-11-16T18:00:00Z');
  const url = pickupCheckoutUrl('https://buy.stripe.com/example', 33, '20261119', now);
  assert.equal(new URL(url).searchParams.get('client_reference_id'), 'laptop-33-pickup-20261119');
  assert.equal(pickupCheckoutUrl('https://buy.stripe.com/example', 33, '20261117', now), null);
  assert.equal(pickupCheckoutUrl('https://buy.stripe.com/example', 33, '20261126', now), null);
});

test('holiday pickups are unavailable without changing the standard schedule or cutoff', () => {
  const beforeCutoff = new Date('2026-12-08T02:00:00Z');
  const afterCutoff = new Date('2026-12-08T02:00:00.001Z');
  assert.deepEqual(upcomingPickupSlots(beforeCutoff).slice(0, 4).map(slot => slot.value),
    ['20261208', '20261210', '20270105', '20270107']);
  assert.equal(upcomingPickupSlots(afterCutoff)[0].value, '20261210');
  const base = 'https://buy.stripe.com/example';
  for (const date of ['20261215', '20261217', '20261222', '20261224', '20261229', '20261231']) {
    assert.equal(pickupCheckoutUrl(base, 33, date, beforeCutoff), null);
  }
  for (const date of ['20261210', '20270105']) {
    assert.equal(new URL(pickupCheckoutUrl(base, 33, date, beforeCutoff)).searchParams.get('client_reference_id'),
      'laptop-33-pickup-' + date);
  }
});

test('the six current laptops save $200 until the Stripe cutoff', async () => {
  assert.equal(new Date(saleEndsAt).toISOString(), '2027-01-01T06:59:00.000Z');
  const { products } = JSON.parse(await readFile(new URL('../assets/laptops.json', import.meta.url)));
  const discounted = products.filter(p => laptopSalePrice(p, saleEndsAt - 1) !== null);
  assert.deepEqual(discounted.map(p => p.stockNumber), [27, 28, 30, 31, 37, 39]);
  assert.deepEqual(discounted.map(p => laptopSalePrice(p, saleEndsAt - 1)), [32500, 52500, 90000, 90000, 90000, 80000]);
  assert.ok(discounted.every(p => laptopSalePrice(p, saleEndsAt) === null));
});

test('the sale checkout auto-applies the code without changing the pickup reference', () => {
  const product = { stockNumber: 27, saleStatus: 'available', priceInCents: 52500 };
  const base = 'https://buy.stripe.com/example';
  const before = new URL(laptopCheckoutUrl(product, base, '20270105', new Date(saleEndsAt - 1)));
  assert.equal(before.searchParams.get('prefilled_promo_code'), 'FIREBOLTDEC26');
  assert.equal(before.searchParams.get('client_reference_id'), 'laptop-27-pickup-20270105');
  const after = new URL(laptopCheckoutUrl(product, before.href, '20270105', new Date(saleEndsAt)));
  assert.equal(after.searchParams.get('prefilled_promo_code'), null);
  assert.equal(after.searchParams.get('client_reference_id'), 'laptop-27-pickup-20270105');
  assert.equal(laptopCheckoutUrl(product, base, '20261231', new Date(saleEndsAt - 1)), null);
});
