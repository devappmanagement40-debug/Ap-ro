import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRight,
  Megaphone,
  Play,
} from "lucide-react";
import { useI18n, type Lang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { LanguagePicker } from "@/components/language-picker";
import { FloatingSupport } from "@/components/floating-support";
import { BalanceActionCard } from "@/components/balance-action-card";
import HomeAnnouncementModal from "@/components/home-announcement-modal";
import BannerCarousel from "@/components/banner-carousel";
import { HOME_BANNER_DEFAULT_IMAGES } from "@/lib/banner-defaults";
import { parseBannerImages } from "@/lib/banner-images";
import {
  AXIOM_PRESENTATION,
  DEFAULT_AXIOM_PRESENTATION_CONTENT,
  parseAxiomPresentationContent,
  type AxiomPresentationBlock,
  type AxiomPresentationContent,
} from "@/lib/axiom-presentation";
import axiomGroupLogo from "@assets/generated_images/axiom-group-logo-transparent.png";
import homeFeatureImage from "@assets/generated_images/axiom-home-feature.jpg";
import dekraIso45001 from "@assets/dekra-iso-45001_1795345996606.png";
import aeoCertification from "@assets/aeo-certification_1795345996669.png";
import qualianorCertification from "@assets/qualianor-mainco_1795345996715.jpg";
import dekraIso14001 from "@assets/dekra-iso-14001_1795345996763.png";
import duluxPartner from "@assets/e00687d6d28aebc2774acdfa6f877473_1795345996816.png";
import "./axiom-home.css";

type HomeCopy = {
  bannerLabel: string;
  announcement: string;
  videoTitle: string;
  videoPending: string;
  videoError: string;
  communityTitle: string;
  partnersTitle: string;
  totalBalance: string;
  depositBalance: string;
  depositAction: string;
  withdrawAction: string;
  accountActions: string;
};

const COPY: Record<Lang, HomeCopy> = {
  fr: {
    bannerLabel: "Bannière Axiom",
    announcement: "Annonces Axiom",
    videoTitle: "Présentation de la plateforme",
    videoPending: "La vidéo de présentation sera affichée ici après son téléversement.",
    videoError: "Cette vidéo ne peut pas être lue sur cet appareil.",
    communityTitle: "Liste des membres",
    partnersTitle: "Nos partenaires",
    totalBalance: "Solde total (USDT)",
    depositBalance: "Solde de recharge (USDT)",
    depositAction: "Recharger",
    withdrawAction: "Retirer",
    accountActions: "Actions du compte",
  },
  en: {
    bannerLabel: "Axiom banner",
    announcement: "Axiom announcements",
    videoTitle: "Platform presentation",
    videoPending: "The presentation video will appear here after upload.",
    videoError: "This video cannot be played on this device.",
    communityTitle: "Member list",
    partnersTitle: "Our partners",
    totalBalance: "Total balance (USDT)",
    depositBalance: "Recharge balance (USDT)",
    depositAction: "Deposit",
    withdrawAction: "Withdraw",
    accountActions: "Account actions",
  },
  ar: {
    bannerLabel: "لافتة أكسيوم",
    announcement: "إعلانات أكسيوم",
    videoTitle: "عرض المنصة",
    videoPending: "سيظهر فيديو العرض هنا بعد رفعه.",
    videoError: "تعذّر تشغيل هذا الفيديو على هذا الجهاز.",
    communityTitle: "قائمة الأعضاء",
    partnersTitle: "شركاؤنا",
    totalBalance: "الرصيد الإجمالي (USDT)",
    depositBalance: "رصيد الإيداع (USDT)",
    depositAction: "إيداع",
    withdrawAction: "سحب",
    accountActions: "إجراءات الحساب",
  },
  zh: {
    bannerLabel: "Axiom 横幅",
    announcement: "Axiom 公告",
    videoTitle: "平台介绍",
    videoPending: "介绍视频上传后将在此处播放。",
    videoError: "此设备无法播放该视频。",
    communityTitle: "成员列表",
    partnersTitle: "合作伙伴",
    totalBalance: "总余额 (USDT)",
    depositBalance: "充值余额 (USDT)",
    depositAction: "充值",
    withdrawAction: "提现",
    accountActions: "账户操作",
  },
};

const ANNOUNCEMENT_MESSAGES: Record<Lang, string[]> = {
  fr: [
    "+856*****55 a reçu 200 USDT",
    "+225*****42 a reçu 80 USDT",
    "+221*****18 a terminé une tâche",
    "+44*****63 a reçu 50 USDT",
    "+33*****27 a rejoint Axiom",
    "+234*****41 a reçu 125 USDT",
    "+91*****72 a terminé une tâche",
    "+971*****36 a reçu 90 USDT",
    "+49*****08 a parrainé un membre",
    "+216*****71 a reçu 300 USDT",
  ],
  en: [
    "+856*****55 received 200 USDT",
    "+225*****42 received 80 USDT",
    "+221*****18 completed a task",
    "+44*****63 received 50 USDT",
    "+33*****27 joined Axiom",
    "+234*****41 received 125 USDT",
    "+91*****72 completed a task",
    "+971*****36 received 90 USDT",
    "+49*****08 referred a member",
    "+216*****71 received 300 USDT",
  ],
  ar: [
    "استلم +856*****55 مبلغ 200 USDT",
    "استلم +225*****42 مبلغ 80 USDT",
    "أكمل +221*****18 مهمة",
    "استلم +44*****63 مبلغ 50 USDT",
    "انضم +33*****27 إلى Axiom",
    "استلم +234*****41 مبلغ 125 USDT",
    "أكمل +91*****72 مهمة",
    "استلم +971*****36 مبلغ 90 USDT",
    "أحال +49*****08 عضوًا",
    "استلم +216*****71 مبلغ 300 USDT",
  ],
  zh: [
    "+856*****55 收到 200 USDT",
    "+225*****42 收到 80 USDT",
    "+221*****18 完成了一项任务",
    "+44*****63 收到 50 USDT",
    "+33*****27 加入了 Axiom",
    "+234*****41 收到 125 USDT",
    "+91*****72 完成了一项任务",
    "+971*****36 收到 90 USDT",
    "+49*****08 邀请了一位成员",
    "+216*****71 收到 300 USDT",
  ],
};

const SAFE_HOME_VIDEO_URL = /^\/uploads\/home-videos\/home-video-[a-f0-9]{32}\.(?:mp4|webm)$/i;
const COMMUNITY_EMAIL_CONTACTS = [
  "jea*****ssi@gmail.com",
  "mar*****ore@gmail.com",
  "dav*****ffi@gmail.com",
  "pau*****sah@gmail.com",
  "ale*****llo@gmail.com",
  "jun*****one@gmail.com",
  "emm*****yao@gmail.com",
  "chr*****mba@gmail.com",
  "mic*****ara@gmail.com",
  "dan*****jei@gmail.com",
  "ste*****ame@gmail.com",
  "pat*****ure@gmail.com",
  "rol*****kam@gmail.com",
  "arn*****ffi@gmail.com",
  "ced*****ble@gmail.com",
  "kev*****ago@gmail.com",
  "fra*****nan@gmail.com",
  "bri*****yao@gmail.com",
  "ric*****dio@gmail.com",
  "eri*****san@gmail.com",
  "san*****one@gmail.com",
  "gra*****ogo@gmail.com",
  "est*****llo@gmail.com",
  "mar*****ssi@gmail.com",
  "lin*****ore@gmail.com",
  "glo*****ffi@gmail.com",
  "jul*****sah@gmail.com",
  "sar*****nan@gmail.com",
  "elo*****yao@gmail.com",
  "ami*****ure@gmail.com",
];
const COMMUNITY_SAMPLE_AMOUNTS = [
  "$ 2 000,00",
  "$ 3 000,00",
  "$ 450,00",
  "$ 1 250,00",
  "$ 850,00",
  "$ 500,00",
  "$ 1 800,00",
  "$ 700,00",
];
const COMMUNITY_PHONE_CONTACTS = [
  "+225 01 *** 567",
  "+44 7401 *** 567",
  "+33 6 *** 78",
  "+49 1511 *** 678",
  "+34 612 *** 78",
  "+351 912 *** 678",
  "+39 333 *** 567",
  "+234 803 *** 567",
  "+233 24 *** 567",
  "+221 77 *** 67",
  "+237 6 *** 78",
  "+228 90 *** 56",
  "+27 82 *** 567",
  "+212 6 *** 78",
  "+20 10 *** 567",
  "+216 20 *** 456",
  "+961 70 *** 456",
  "+971 50 *** 567",
  "+90 532 *** 67",
  "+91 98765 *** 210",
  "+86 138 *** 678",
  "+81 90 *** 678",
  "+61 412 *** 678",
  "+63 917 *** 567",
  "+62 812 *** 890",
  "+880 1712 *** 678",
  "+92 300 *** 567",
  "+55 11 *** 678",
  "+52 55 *** 678",
  "+1 202 *** 123",
];
const DEMO_COMMUNITY_MEMBERS = COMMUNITY_EMAIL_CONTACTS.flatMap((contact, index) => {
  return [
    {
      contact,
      amount: COMMUNITY_SAMPLE_AMOUNTS[index % COMMUNITY_SAMPLE_AMOUNTS.length],
    },
    {
      contact: COMMUNITY_PHONE_CONTACTS[index],
      amount: COMMUNITY_SAMPLE_AMOUNTS[(index + 1) % COMMUNITY_SAMPLE_AMOUNTS.length],
    },
  ];
});

const PARTNERS = [
  { name: "DEKRA ISO 45001", src: dekraIso45001 },
  { name: "AEO Certification", src: aeoCertification },
  { name: "Qualianor RP Entreprise", src: qualianorCertification },
  { name: "DEKRA ISO 14001", src: dekraIso14001 },
  { name: "Dulux", src: duluxPartner, wide: true },
];

function HomePage() {
  const [, navigate] = useLocation();
  const { lang } = useI18n();
  const { user } = useAuth();
  const copy = COPY[lang];
  const presentation = AXIOM_PRESENTATION[lang];
  const { data: savedPresentation } = useQuery<AxiomPresentationContent>({
    queryKey: ["/api/axiom-presentation"],
  });
  const presentationContent = parseAxiomPresentationContent(
    savedPresentation ?? DEFAULT_AXIOM_PRESENTATION_CONTENT,
  )[lang];
  const presentationExcerpt = presentationContent.blocks
    .filter(
      (block): block is Extract<AxiomPresentationBlock, { type: "lead" | "paragraph" }> =>
        block.type === "lead" || block.type === "paragraph",
    )
    .slice(0, 3)
    .map((block) => block.text.trim())
    .filter(Boolean)
    .join(" ");
  const depositBalance = Number(user?.balanceUsdt);
  const earningsBalance = Number(user?.totalEarningsUsdt);
  const totalBalance = Number.isFinite(earningsBalance) ? earningsBalance : 0;
  const [videoError, setVideoError] = useState(false);
  const { data: settings = {} } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
  });
  const bannerImages = useMemo(
    () => parseBannerImages(settings.axiomHomeBannerImages, HOME_BANNER_DEFAULT_IMAGES),
    [settings.axiomHomeBannerImages],
  );
  const configuredVideoUrl = settings.homePresentationVideoUrl || "";
  const videoUrl = SAFE_HOME_VIDEO_URL.test(configuredVideoUrl) ? configuredVideoUrl : "";

  useEffect(() => {
    setVideoError(false);
  }, [videoUrl]);

  return (
    <main
      className="ielp-home-page axiom-home-page"
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      data-testid="axiom-home-page"
    >
      <div className="ielp-home-shell axiom-home-shell">
        <header className="ielp-home-header axiom-home-header">
          <a
            className="axiom-home-brand"
            href="/"
            aria-label="Axiom Group"
            onClick={(event) => {
              event.preventDefault();
              navigate("/");
            }}
          >
            <img src={axiomGroupLogo} alt="Axiom Group" />
          </a>
          <div className="ielp-home-header__actions axiom-home-header__actions">
            <LanguagePicker variant="home" />
          </div>
        </header>

        <div className="axiom-home-content">
          <section className="axiom-home-banner" aria-label={copy.bannerLabel}>
            <BannerCarousel images={bannerImages} height={202} autoPlayMs={4200} rounded />
          </section>

          <div
            className="axiom-home-announcement"
            role="region"
            aria-label={copy.announcement}
          >
            <Megaphone size={18} aria-hidden="true" />
            <div className="axiom-home-announcement__viewport">
              <div
                className="axiom-home-announcement__track"
                aria-hidden="true"
                dir={lang === "ar" ? "rtl" : "ltr"}
                style={{ animationDuration: `${ANNOUNCEMENT_MESSAGES[lang].length * 4.2}s` }}
              >
                {[false, true].map((isDuplicate) => (
                  <div
                    className="axiom-home-announcement__group"
                    key={isDuplicate ? "announcement-duplicate" : "announcement"}
                  >
                    {ANNOUNCEMENT_MESSAGES[lang].map((message, index) => (
                      <span className="axiom-home-announcement__item" key={`${isDuplicate}-${index}`}>
                        {message}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
              <span className="sr-only">{ANNOUNCEMENT_MESSAGES[lang].join(". ")}</span>
            </div>
          </div>

          {user && (
            <BalanceActionCard
              totalBalance={totalBalance}
              depositBalance={Number.isFinite(depositBalance) ? depositBalance : 0}
              lang={lang}
              labels={{
                totalBalance: copy.totalBalance,
                depositBalance: copy.depositBalance,
                deposit: copy.depositAction,
                withdraw: copy.withdrawAction,
                actionsLabel: copy.accountActions,
              }}
              testIdPrefix="home"
              className="axiom-home-balance-card"
            />
          )}

          <section className="axiom-home-profile" aria-labelledby="axiom-home-profile-title">
            <div className="axiom-home-profile__heading">
              <h2 id="axiom-home-profile-title">{presentationContent.pageTitle || presentation.cardTitle}</h2>
              <Link
                className="axiom-home-profile__cta"
                href="/about"
                aria-label={presentation.openLabel}
              >
                <ChevronRight
                  size={26}
                  aria-hidden="true"
                  className={lang === "ar" ? "rotate-180" : undefined}
                />
              </Link>
            </div>
            <p>{presentationExcerpt || presentation.excerpt}</p>
          </section>

          <section className="axiom-home-video" aria-labelledby="axiom-home-video-title">
            <h2 id="axiom-home-video-title">{copy.videoTitle}</h2>
            {videoUrl && !videoError ? (
              <video
                key={videoUrl}
                className="axiom-home-video__player"
                autoPlay
                controls
                muted
                playsInline
                preload="metadata"
                poster={homeFeatureImage}
                aria-label={copy.videoTitle}
                onError={() => setVideoError(true)}
              >
                <source
                  src={videoUrl}
                  type={videoUrl.endsWith(".webm") ? "video/webm" : "video/mp4"}
                />
              </video>
            ) : (
              <div
                className="axiom-home-video__empty"
                role={videoError ? "alert" : "status"}
                style={{ backgroundImage: `linear-gradient(rgba(5, 12, 23, .68), rgba(5, 12, 23, .78)), url("${homeFeatureImage}")` }}
              >
                <span className="axiom-home-video__play" aria-hidden="true">
                  <Play size={19} fill="currentColor" />
                </span>
                <span>{videoError ? copy.videoError : copy.videoPending}</span>
              </div>
            )}
          </section>

          <section className="axiom-home-community" aria-labelledby="axiom-home-community-title">
            <h2 id="axiom-home-community-title">{copy.communityTitle}</h2>
            <div
              className="axiom-home-community__list"
              role="region"
              aria-label={copy.communityTitle}
              tabIndex={0}
            >
              <div
                className="axiom-home-community__track"
                style={{ animationDuration: `${DEMO_COMMUNITY_MEMBERS.length * 2.8}s` }}
              >
                {[false, true].map((isDuplicate) => (
                  <div
                    className="axiom-home-community__sequence"
                    aria-hidden={isDuplicate || undefined}
                    key={isDuplicate ? "duplicate" : "original"}
                  >
                    {DEMO_COMMUNITY_MEMBERS.map((member, index) => (
                      <article
                        className="axiom-home-community__row"
                        key={`${isDuplicate ? "duplicate" : "member"}-${index}`}
                      >
                        <span className="axiom-home-community__icon" aria-hidden="true">
                          <img src={axiomGroupLogo} alt="" />
                        </span>
                        <strong className="axiom-home-community__contact">{member.contact}</strong>
                        <span className="axiom-home-community__value">{member.amount}</span>
                      </article>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="axiom-home-partners" aria-labelledby="axiom-home-partners-title">
            <h2 id="axiom-home-partners-title">{copy.partnersTitle}</h2>
            <div className="axiom-home-partners__grid">
              {PARTNERS.map((partner) => (
                <div
                  className={`axiom-home-partners__tile${partner.wide ? " axiom-home-partners__tile--wide" : ""}`}
                  key={partner.name}
                >
                  <img src={partner.src} alt={partner.name} loading="lazy" decoding="async" />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <HomeAnnouncementModal />
      <FloatingSupport placement="home" />
    </main>
  );
}

export default HomePage;
