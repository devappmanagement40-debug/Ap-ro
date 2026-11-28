export function getProductImageUrl(imageUrl: string | null | undefined): string | null {
  const url = imageUrl?.trim();
  if (!url) return null;

  let path = url;
  try {
    path = new URL(url, "https://local.invalid").pathname;
  } catch {
    // Continue with the original value when it is not URL-shaped.
  }

  const isLegacyImage =
    /(?:^|[-_/])(?:diamant|tgood|tgoog|ielp)(?=[-_/]|$)|mining|minerai|mine-travaux|leadership-banner/i.test(path);
  return isLegacyImage ? null : url;
}
