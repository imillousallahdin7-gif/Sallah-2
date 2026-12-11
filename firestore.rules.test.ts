/**
 * Firestore Security Rules Test Suite (Phase 0 TDD)
 * Designed for @firebase/rules-unit-testing against the Firestore Emulator.
 */
import assert from 'node:assert/strict';

export const ADMIN_EMAIL = 'abdllahibhir2019@gmail.com';

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated product write is denied',
    auth: null,
    op: 'create',
    path: 'products/p1',
    expectDenied: true,
  },
  {
    name: '2. Non-admin non-anonymous authenticated user cannot write to products',
    auth: {
      uid: 'u-other',
      email: 'other@example.com',
      email_verified: true,
      firebase: { sign_in_provider: 'google.com' },
    },
    op: 'create',
    path: 'products/p1',
    expectDenied: true,
  },
  {
    name: '3. Admin email with email_verified=false is denied',
    auth: { uid: 'u-spoof', email: ADMIN_EMAIL, email_verified: false },
    op: 'create',
    path: 'products/p1',
    expectDenied: true,
  },
  {
    name: '4. Shadow field on product create is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p1',
    payloadExtra: { shadowField: true },
    expectDenied: true,
  },
  {
    name: '5. oldPrice <= price is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p2',
    sizes: [{ id: 's1', label: '50 ml', price: 300, oldPrice: 280, inStock: true }],
    expectDenied: true,
  },
  {
    name: '6. Zero or negative price is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p3',
    sizes: [{ id: 's1', label: '50 ml', price: 0, inStock: true }],
    expectDenied: true,
  },
  {
    name: '7. Oversized nameFr (> 140 chars) is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p4',
    nameFr: 'a'.repeat(141),
    expectDenied: true,
  },
  {
    name: '8. Empty images array is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p5',
    images: [],
    expectDenied: true,
  },
  {
    name: '9. Orphaned categoryId is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/p6',
    categoryId: 'does-not-exist',
    expectDenied: true,
  },
  {
    name: '10. Invalid document ID is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'create',
    path: 'products/bad$id',
    expectDenied: true,
  },
  {
    name: '11. Mutating createdAt on update is denied',
    auth: { uid: 'u-admin', email: ADMIN_EMAIL, email_verified: true },
    op: 'update',
    path: 'products/p1',
    expectDenied: true,
  },
  {
    name: '12. Public user reading inactive product is denied',
    auth: null,
    op: 'get',
    path: 'products/inactive-1',
    expectDenied: true,
  },
];

assert.equal(DIRTY_DOZEN_CASES.length, 12);
