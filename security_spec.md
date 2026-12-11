# Security Specification — Maison Parfums & Beauté

## 1. Data Invariants
1. Admin write operations (`create`, `update`, `delete`) on `categories`, `products`, `settings`, and `product_images`, as well as reading inactive `categories`/`products` and listing `product_images`, require an authenticated admin session (`isAdmin()`): either the verified store owner email (`abdllahibhir2019@gmail.com` with `email_verified == true`) or an authenticated Firebase Anonymous session (`request.auth.token.firebase.sign_in_provider == 'anonymous'`) established silently after passing the admin password gate. Unauthenticated requests (`request.auth == null`) are always denied for writes.
2. Public visitors may only `get` or `list` `categories` and `products` where `active == true`, `get` `settings/main`, and `get` individual `product_images/{imageId}` documents.
3. Every `Product` must have bounded `nameFr`/`nameAr` (`<= 140` chars each, optional in either language), at least 1 `image`, between 1 and 8 `sizes`, and every size must satisfy `price > 0` and `(oldPrice == undefined || oldPrice > price)`.
4. Every `Product.categoryId` must reference an existing document in `/categories/{categoryId}` (including atomic `existsAfter` support for batch seeding).
5. Client-supplied `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt` is immutable on update.
6. `product_images` documents only accept `image/webp` data URLs within `<= 110000` bytes (`<= 270000` bytes for `hero_*`) and are immutable after creation.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Request with `auth == null` writing to `/products/evil-1`.
2. **Non-Admin Non-Anonymous Authenticated Write**: Signed-in user `imillousallahdin7@gmail.com` attempting to create/update a product.
3. **Unverified Admin Email Spoof**: Signed-in token with `email == 'abdllahibhir2019@gmail.com'` and `email_verified == false`.
4. **Shadow Field Injection**: Admin create payload containing extra field `isVerified: true` or `adminNote: "x"`.
5. **Invalid oldPrice (<= price)**: Product size with `price: 300, oldPrice: 250` or `oldPrice: 300`.
6. **Zero/Negative Price**: Product size with `price: 0` or `price: -50`.
7. **Missing FR Name**: Product with `nameFr: ""`.
8. **Empty Images or Sizes Array**: Product with `images: []` or `sizes: []`.
9. **Orphaned Category Reference**: Product referencing non-existent `categoryId: "non-existent-cat"`.
10. **ID Poisoning**: Document ID > 128 characters or containing `$` / spaces.
11. **Timestamp Forgery / Mutation**: Product update attempting to overwrite `createdAt` or set `updatedAt` in the past.
12. **Public Inactive Product Scrape**: Unauthenticated `list` or `get` on `products` with `active == false`.
