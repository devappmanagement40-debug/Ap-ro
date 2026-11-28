import { useQuery } from "@tanstack/react-query";

interface PublicSupportLinks {
  supportLink?: string;
  support2Link?: string;
  supportType?: string;
  support2Type?: string;
  supportEnabled?: string;
  support2Enabled?: string;
  floatingSupportTarget?: string;
}

async function fetchPublicSupportLinks(): Promise<PublicSupportLinks> {
  const response = await fetch("/api/settings/links");
  if (!response.ok) throw new Error("Impossible de charger le lien Telegram.");
  return response.json();
}

function validateTelegramLink(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      !["t.me", "telegram.me"].includes(url.hostname.toLowerCase()) ||
      url.pathname === "/"
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function useTelegramSupportLink(): string | null {
  const { data } = useQuery({
    queryKey: ["/api/settings/links"],
    queryFn: fetchPublicSupportLinks,
    staleTime: 60_000,
    retry: 1,
  });

  if (!data) return null;
  const useSecondLink = data.floatingSupportTarget === "support2";
  const enabled = useSecondLink ? data.support2Enabled : data.supportEnabled;
  const type = useSecondLink ? data.support2Type : data.supportType;
  const link = useSecondLink ? data.support2Link : data.supportLink;

  if (enabled === "false" || type !== "telegram") return null;
  return validateTelegramLink(link);
}

export function openTelegramSupportLink(link: string | null): boolean {
  if (!link) return false;
  window.open(link, "_blank", "noopener,noreferrer");
  return true;
}
