// The logos of the software products: small square tiles (public/images/products), cropped from the logo files and compressed. Keyed by the product's page address
// (tender-connect, scale, sync) and by the key the product list uses (tender-management is Scale, all-in-one is Sync). Scale+ has a tile too, ready for when it is offered.
const BY_SLUG: Record<string, string> = {
  "tender-connect": "/images/products/tender-connect-v2.webp",
  scale: "/images/products/scale-v2.webp",
  sync: "/images/products/sync-v2.webp",
  "scale-plus": "/images/products/scale-plus-v2.webp",
};
const SLUG_OF_KEY: Record<string, string> = { "tender-connect": "tender-connect", "tender-management": "scale", "all-in-one": "sync" };

/** The logo tile of a product, by its page address or its key; null for a product that has none. */
export const productLogo = (slugOrKey: string): string | null => BY_SLUG[slugOrKey] ?? BY_SLUG[SLUG_OF_KEY[slugOrKey] ?? ""] ?? null;
