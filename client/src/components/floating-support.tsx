import { useRef, useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { openTelegramSupportLink, useTelegramSupportLink } from "@/lib/telegram-support";
import authSupportAvatar from "@assets/generated_images/axiom-asian-customer-service-avatar.jpg";

interface FloatingSupportProps {
  bottomOffset?: number;
  placement?: "bottom" | "auth" | "home";
  rightOffset?: number;
  zIndex?: number;
}

export function FloatingSupport({
  bottomOffset = 24,
  placement = "bottom",
  rightOffset = 18,
  zIndex = 200,
}: FloatingSupportProps) {
  const { t } = useI18n();
  const telegramSupportLink = useTelegramSupportLink();

  // Drag state
  const btnRef = useRef<HTMLButtonElement>(null);
  const dragging = useRef(false);
  const didDrag = useRef(false);
  const startPos = useRef({ x: 0, y: 0 });
  const startOffset = useRef({ x: 0, y: 0 });

  const [pos, setPos] = useState<{ right: number; bottom: number } | null>(null);

  const buttonSize = placement === "auth" ? 56 : placement === "home" ? 52 : 64;

  useEffect(() => {
    if (placement !== "home") {
      setPos({
        right: placement === "auth" ? 10 : rightOffset,
        bottom: placement === "auth"
          ? Math.max(0, window.innerHeight / 2 - buttonSize)
          : bottomOffset + 40,
      });
      return;
    }
    const resetPosition = () => {
      setPos({
        right: Math.max(10, (window.innerWidth - 480) / 2 + 10),
        bottom: Math.max(0, window.innerHeight / 2 - buttonSize),
      });
    };
    resetPosition();
    window.addEventListener("resize", resetPosition);
    return () => window.removeEventListener("resize", resetPosition);
  }, [bottomOffset, buttonSize, placement, rightOffset]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!btnRef.current || pos === null) return;
    dragging.current = true;
    didDrag.current = false;
    btnRef.current.setPointerCapture(e.pointerId);
    startPos.current = { x: e.clientX, y: e.clientY };
    const rect = btnRef.current.getBoundingClientRect();
    startOffset.current = { x: rect.left, y: rect.top };
    e.preventDefault();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current || pos === null) return;
    const dx = e.clientX - startPos.current.x;
    const dy = e.clientY - startPos.current.y;
    const dragThreshold = e.pointerType === "touch" ? 10 : 4;
    if (Math.abs(dx) > dragThreshold || Math.abs(dy) > dragThreshold) didDrag.current = true;

    const newLeft = startOffset.current.x + dx;
    const newTop = startOffset.current.y + dy;
    const clampedLeft = Math.max(0, Math.min(window.innerWidth - buttonSize, newLeft));
    const clampedTop = Math.max(0, Math.min(window.innerHeight - buttonSize, newTop));

    setPos({
      right: window.innerWidth - clampedLeft - buttonSize,
      bottom: window.innerHeight - clampedTop - buttonSize,
    });
  };

  const onPointerUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
  };

  const onPointerCancel = () => {
    dragging.current = false;
    didDrag.current = false;
  };

  const onClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const wasDragged = didDrag.current;
    didDrag.current = false;
    if (!wasDragged) {
      openTelegramSupportLink(telegramSupportLink);
    }
  };

  if (pos === null || !telegramSupportLink) return null;

  return (
    <button
      ref={btnRef}
      type="button"
      aria-label={t.customerService}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}
      data-testid="floating-support-launcher"
      style={{
        position: "fixed",
        right: pos.right,
        bottom: pos.bottom,
        zIndex,
        width: buttonSize,
        height: buttonSize,
        borderRadius: "50%",
        border: placement === "auth" || placement === "home"
          ? "2px solid rgba(255,255,255,.95)"
          : "none",
        padding: 0,
        cursor: "grab",
        background: "#fff",
        boxShadow: "0 4px 16px rgba(0,0,0,0.25), 0 0 10px rgba(0,0,0,0.25)",
        overflow: "hidden",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      <img
        src={authSupportAvatar}
        alt={t.customerService}
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center 42%",
          display: "block",
          pointerEvents: "none",
        }}
      />
    </button>
  );
}
