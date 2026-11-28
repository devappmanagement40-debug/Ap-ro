const BANNER_CONFIG_VERSION = 1;

function cleanImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((image): image is string => typeof image === "string" && image.trim().length > 0)
    .map((image) => image.trim());
}

function isLegacyBrandImage(image: string): boolean {
  let path = image;
  try {
    path = new URL(image, "https://local.invalid").pathname;
  } catch {
    // Keep valid relative paths even if they are not URL-shaped.
  }
  return /(?:^|[-_/])(?:diamant|tgood|tgoog|ielp)(?=[-_/]|$)|mining|minerai|mine-travaux|leadership-banner/i.test(path);
}

export function parseBannerImages(value: string | undefined, fallback: readonly string[]): string[] {
  if (typeof value !== "string" || !value.trim()) return [...fallback];

  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const images = cleanImages(parsed).filter((image) => !isLegacyBrandImage(image));
      return images.length > 0 ? images : [...fallback];
    }

    if (
      parsed &&
      typeof parsed === "object" &&
      "version" in parsed &&
      parsed.version === BANNER_CONFIG_VERSION &&
      "configured" in parsed &&
      parsed.configured === true &&
      "images" in parsed
    ) {
      const configuredImages = cleanImages(parsed.images);
      const images = configuredImages.filter((image) => !isLegacyBrandImage(image));
      return configuredImages.length > 0 && images.length === 0 ? [...fallback] : images;
    }
  } catch {
    // Invalid values use the built-in default.
  }

  return [...fallback];
}

export function serializeBannerImages(images: readonly string[]): string {
  return JSON.stringify({
    version: BANNER_CONFIG_VERSION,
    configured: true,
    images: cleanImages(images),
  });
}