import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getContent,
  getHomeAnnouncementBody,
  getHomePopupContentDefault,
  hasObsoletePaymentCopy,
} from "@/lib/content";

const LEGACY_COMPANY_COPY = /\b(?:DIAMANT|TGOOD|TGOOG|IELP)\b|entreprise\s+minière|secteur\s+minier|mining\s+company/i;

export default function HomeAnnouncementModal() {
  const [open, setOpen] = useState(true);
  const { data: settings = {} } = useQuery<Record<string, string>>({ queryKey: ["/api/settings"] });

  const defaultTitle = getHomePopupContentDefault("content_home_popupTitle");
  const legacyTitle = settings.popupTitle?.trim() || defaultTitle;
  const safeLegacyTitle =
    hasObsoletePaymentCopy(legacyTitle) || LEGACY_COMPANY_COPY.test(legacyTitle)
      ? defaultTitle
      : legacyTitle;
  const configuredTitle = getContent(settings, "content_home_popupTitle", safeLegacyTitle);
  const titleName = configuredTitle.replace(/^annonce\s+/i, "").trim() || "Axiom Group";
  const popupTitle = /^bienvenue sur\b/i.test(titleName) ? titleName : `Bienvenue sur ${titleName}`;
  const { intro: popupIntro, lines: popupLines } = getHomeAnnouncementBody(settings);
  const confirmLabel = settings.popupConfirmLabel?.trim();
  const popupConfirmLabel =
    confirmLabel
      && confirmLabel.toLowerCase() !== "thankyou"
      && !hasObsoletePaymentCopy(confirmLabel)
      && !LEGACY_COMPANY_COPY.test(confirmLabel)
      ? confirmLabel
      : "OK";
  const configuredButtonValue = settings.popupButtonLabel?.trim();
  const configuredButtonLabel = configuredButtonValue
    && !hasObsoletePaymentCopy(configuredButtonValue)
    && !LEGACY_COMPANY_COPY.test(configuredButtonValue)
    ? configuredButtonValue
    : "";

  // The homepage announcement must point to the configured official channel,
  // not to the customer-support link.
  const telegramUrl = settings.channelEnabled === "false"
    ? ""
    : (settings.channelLink || "").trim();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="grid h-[min(86dvh,860px)] max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-[560px] grid-rows-[22%_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-[16px] border-2 border-[#13a8d4] bg-white p-0 text-[#172033] shadow-[0_24px_80px_rgba(3,9,22,0.58)] [&>button]:hidden"
      >
        <header className="relative min-h-0 overflow-hidden bg-[#0d1020]">
          <DialogTitle className="absolute left-[8%] top-1/2 z-10 max-w-[64%] -translate-y-1/2 font-['Arial'] text-[clamp(22px,5vw,36px)] font-bold leading-[1.08] tracking-[-0.025em] text-white">
            {popupTitle}
          </DialogTitle>
          <img
            src="/axiom-group-favicon-192.png"
            alt=""
            aria-hidden="true"
            className="absolute right-[3%] top-0 h-full w-[37%] object-contain object-center"
          />
          <svg
            className="absolute inset-x-0 bottom-[-1px] h-[19%] w-full"
            viewBox="0 0 700 62"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 40c17-3 18-18 38-16 10-16 34-15 43 0 18-14 43-6 48 9 17-9 39-9 52 3 14-17 40-21 55-4 17-23 51-18 61 2 14-16 41-15 52 2 13-18 44-15 51 3 15-8 37-6 47 5 19-22 51-18 61-1 20-10 39-5 49 8 17-16 42-14 55 1 18-11 41-5 48 7v23H0z"
              fill="#fff"
            />
          </svg>
        </header>

        <main className="min-h-0 overflow-y-auto bg-white px-[8.5%] pb-[2%] pt-[5.5%]">
          <DialogDescription className="mb-[clamp(10px,2.4vw,18px)] text-[clamp(16px,3.8vw,21px)] font-medium leading-[1.35] text-[#172033]">
            {popupIntro}
          </DialogDescription>
          <ol className="space-y-[clamp(12px,2.6vw,21px)] text-[clamp(16px,3.8vw,21px)] font-normal leading-[1.38] text-[#172033]">
            {popupLines.map((line, index) => (
              <li
                key={`${index}-${line}`}
                className="grid grid-cols-[1.35em_minmax(0,1fr)] gap-[0.12em]"
              >
                <span aria-hidden="true" className="font-bold text-[#8caf2d]">{index + 1}.</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </main>

        <footer className="space-y-[clamp(9px,2.4vw,18px)] bg-white px-[6%] pb-[4%] pt-[2.5%]">
          <button
            type="button"
            onClick={() => telegramUrl && window.open(telegramUrl, "_blank", "noopener,noreferrer")}
            disabled={!telegramUrl}
            className="flex min-h-[clamp(52px,12.2vw,82px)] w-full items-center justify-center gap-[clamp(8px,1.8vw,14px)] rounded-[10px] border-2 border-[#8caf2d] bg-[#a8cf3f] px-3 py-2 text-center text-[clamp(16px,3.8vw,21px)] font-semibold leading-[1.25] text-[#101827] shadow-[0_4px_14px_rgba(168,207,63,0.35)] transition-[transform,filter,box-shadow] hover:brightness-[1.04] active:translate-y-px active:shadow-none disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:brightness-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13a8d4] focus-visible:ring-offset-2"
            data-testid="button-popup-telegram"
          >
            <span className="flex h-[clamp(30px,7vw,50px)] w-[clamp(30px,7vw,50px)] shrink-0 items-center justify-center rounded-full bg-[#13a8d4] text-white">
              <Send
                className="h-[clamp(17px,3.7vw,27px)] w-[clamp(17px,3.7vw,27px)]"
                fill="currentColor"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </span>
            <span>
              {telegramUrl
                ? configuredButtonLabel || "Rejoindre le groupe de discussion Telegram"
                : "Canal Telegram non configuré"}
            </span>
          </button>
          <DialogClose asChild>
            <button
              type="button"
              className="min-h-[clamp(48px,10vw,72px)] w-full rounded-[10px] border-2 border-[#13a8d4] bg-[#101827] px-4 py-2 text-[clamp(17px,3.8vw,22px)] font-bold leading-tight text-white transition-colors hover:bg-[#182033] active:bg-[#111522] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a8cf3f] focus-visible:ring-offset-2"
              data-testid="button-announcement-confirm"
            >
              {popupConfirmLabel}
            </button>
          </DialogClose>
        </footer>
      </DialogContent>
    </Dialog>
  );
}