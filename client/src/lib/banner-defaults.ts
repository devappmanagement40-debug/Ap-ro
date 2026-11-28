import homeBanner from "@assets/generated_images/axiom-home-banner.jpg";
import homeFeature from "@assets/generated_images/axiom-home-feature.jpg";

export const HOME_BANNER_DEFAULT_IMAGES: string[] = [homeBanner, homeFeature];

export const ACCOUNT_BANNER_DEFAULT_POSTERS: {
  id: string;
  src: string;
  slideWidth: number;
  fit: "cover" | "contain";
}[] = [
  { id: "axiom-group-logo", src: "/axiom-group-favicon-192.png", slideWidth: 192, fit: "contain" },
];

export const ACCOUNT_BANNER_DEFAULT_IMAGES = ACCOUNT_BANNER_DEFAULT_POSTERS.map(({ src }) => src);

export function buildAccountBannerPosters(images: readonly string[]) {
  return images.map((src, index) => {
    const defaults =
      ACCOUNT_BANNER_DEFAULT_POSTERS.find((poster) => poster.src === src) ??
      ACCOUNT_BANNER_DEFAULT_POSTERS[index];

    return {
      id: defaults?.id ?? `custom-${index}`,
      src,
      slideWidth: defaults?.slideWidth ?? 220,
      fit: defaults?.fit ?? "cover",
    };
  });
}