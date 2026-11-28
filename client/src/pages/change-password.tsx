import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Eye, EyeOff, ChevronLeft } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n, type Lang } from "@/lib/i18n";
import { FloatingSupport } from "@/components/floating-support";
import { PasswordStrengthIndicator } from "@/components/password-strength-indicator";
import { hasMinimumPasswordLength, MIN_PASSWORD_LENGTH } from "@shared/password-strength";
import "./change-password.css";

const COPY: Record<Lang, {
  title: string;
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
  confirm: string;
  back: string;
  show: (field: string) => string;
  hide: (field: string) => string;
}> = {
  fr: {
    title: "Changer le mot de passe",
    oldPassword: "ancien mot de passe",
    newPassword: "nouveau mot de passe",
    confirmPassword: "Ré-entrez le nouveau mot de passe",
    confirm: "Confirmer",
    back: "Retour",
    show: (field) => `Afficher ${field}`,
    hide: (field) => `Masquer ${field}`,
  },
  en: {
    title: "Change password",
    oldPassword: "Old password",
    newPassword: "New password",
    confirmPassword: "Re-enter the new password",
    confirm: "Confirm",
    back: "Back",
    show: (field) => `Show ${field}`,
    hide: (field) => `Hide ${field}`,
  },
  ar: {
    title: "تغيير كلمة المرور",
    oldPassword: "كلمة المرور القديمة",
    newPassword: "كلمة المرور الجديدة",
    confirmPassword: "أعد إدخال كلمة المرور الجديدة",
    confirm: "تأكيد",
    back: "رجوع",
    show: (field) => `إظهار ${field}`,
    hide: (field) => `إخفاء ${field}`,
  },
  zh: {
    title: "修改密码",
    oldPassword: "旧密码",
    newPassword: "新密码",
    confirmPassword: "重新输入新密码",
    confirm: "确认",
    back: "返回",
    show: (field) => `显示${field}`,
    hide: (field) => `隐藏${field}`,
  },
};

export default function ChangePasswordPage() {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const copy = COPY[lang];

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const changePasswordMutation = useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      const response = await apiRequest("POST", "/api/change-password", data);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || t.errorOccurred);
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: t.passwordSuccess, description: t.passwordSuccessDesc });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      navigate("/account");
    },
    onError: (error: Error) => {
      toast({ title: error.message || t.errorOccurred, variant: "destructive" });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: t.requiredFields, description: t.fillAllFields, variant: "destructive" });
      return;
    }
    if (!hasMinimumPasswordLength(newPassword)) {
      toast({ title: t.passwordTooShort, description: t.minSixCharsRequired, variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: t.errPasswordMismatch, variant: "destructive" });
      return;
    }
    changePasswordMutation.mutate({ currentPassword, newPassword });
  };

  const fields = [
    {
      id: "current",
      placeholder: copy.oldPassword,
      value: currentPassword,
      onChange: setCurrentPassword,
      show: showCurrent,
      toggleShow: () => setShowCurrent((value) => !value),
      testId: "input-current-password",
      autoComplete: "current-password",
    },
    {
      id: "new",
      placeholder: copy.newPassword,
      value: newPassword,
      onChange: setNewPassword,
      show: showNew,
      toggleShow: () => setShowNew((value) => !value),
      testId: "input-new-password",
      autoComplete: "new-password",
    },
    {
      id: "confirm",
      placeholder: copy.confirmPassword,
      value: confirmPassword,
      onChange: setConfirmPassword,
      show: showConfirm,
      toggleShow: () => setShowConfirm((value) => !value),
      testId: "input-confirm-password",
      autoComplete: "new-password",
    },
  ];

  return (
    <main className="axiom-password-page" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="axiom-password-shell">
        <header className="axiom-password-header">
          <button
            type="button"
            onClick={() => navigate("/account")}
            className="axiom-password-header__back"
            aria-label={copy.back}
            data-testid="button-back"
          >
            <ChevronLeft size={25} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1>{copy.title}</h1>
          <span className="axiom-password-header__spacer" aria-hidden="true" />
        </header>

        <form className="axiom-password-form" onSubmit={handleSubmit}>
          {fields.map((field) => (
            <div key={field.id}>
              <div className="axiom-password-field">
                <input
                  id={`password-${field.id}`}
                  type={field.show ? "text" : "password"}
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  placeholder={field.placeholder}
                  aria-label={field.placeholder}
                  autoComplete={field.autoComplete}
                  minLength={field.id === "new" ? MIN_PASSWORD_LENGTH : undefined}
                  data-testid={field.testId}
                />
                <button
                  type="button"
                  className="axiom-password-field__toggle"
                  onClick={field.toggleShow}
                  aria-label={field.show ? copy.hide(field.placeholder) : copy.show(field.placeholder)}
                  data-testid={`button-toggle-${field.id}-password`}
                >
                  {field.show
                    ? <EyeOff size={19} strokeWidth={2} aria-hidden="true" />
                    : <Eye size={19} strokeWidth={2} aria-hidden="true" />}
                </button>
              </div>
              {field.id === "new" && <PasswordStrengthIndicator value={newPassword} />}
            </div>
          ))}

          <button
            type="submit"
            disabled={changePasswordMutation.isPending}
            className="axiom-password-form__submit"
            data-testid="button-change-password-submit"
          >
            {changePasswordMutation.isPending ? (
              <span className="axiom-password-form__loading">
                <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                {t.processing}
              </span>
            ) : copy.confirm}
          </button>
        </form>
      </div>
      <FloatingSupport placement="home" />
    </main>
  );
}
