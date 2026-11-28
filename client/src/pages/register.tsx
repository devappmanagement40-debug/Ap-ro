import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { CountrySelector } from "@/components/country-selector";
import { useI18n } from "@/lib/i18n";
import { AuthScene } from "@/components/auth-scene";
import { AuthMethodTabs, type AuthMethod } from "@/components/auth-method-tabs";
import { fetchAuthCountries, type CountryOption } from "@/lib/countries";
import { DEFAULT_AUTH_COUNTRY_CODE } from "@shared/auth-country-catalog";
import { isCountryCode } from "@shared/country-codes";
import { hasMinimumPasswordLength, MIN_PASSWORD_LENGTH } from "@shared/password-strength";
import { PasswordStrengthIndicator } from "@/components/password-strength-indicator";

interface CaptchaResponse {
  image: string;
}

export default function RegisterPage() {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const { register } = useAuth();
  const { toast } = useToast();
  const { t } = useI18n();
  const [isLoading, setIsLoading] = useState(false);
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [registrationMethod, setRegistrationMethod] = useState<AuthMethod>("email");
  const countryTriggerRef = useRef<HTMLButtonElement>(null);
  const searchParams = new URLSearchParams(searchString);
  const refCode = (
    searchParams.get("invite")
    || searchParams.get("invitation_code")
    || searchParams.get("ref")
    || searchParams.get("invite_code")
    || searchParams.get("money")
    || searchParams.get("reg")
    || ""
  ).trim().toUpperCase();

  const {
    data: countries = [],
    isLoading: countriesLoading,
    isError: countriesError,
  } = useQuery<CountryOption[]>({
    queryKey: ["/api/auth/countries"],
    queryFn: fetchAuthCountries,
  });

  const registerSchema = z.object({
    method: z.enum(["email", "phone"]),
    fullName: z.string().trim().min(2, t.errFullNameRequired),
    email: z.string().optional(),
    phone: z.string().optional(),
    country: z.string().refine(isCountryCode, t.selectCountry),
    password: z.string().refine(hasMinimumPasswordLength, t.errMinPassword),
    confirmPassword: z.string().min(1, t.errConfirmPassword),
    transactionPassword: z.string()
      .min(1, t.errTransactionPasswordRequired)
      .refine(hasMinimumPasswordLength, t.errMinPassword),
    invitationCode: z.string().optional(),
    captchaCode: z.string().trim().min(1, t.authCaptchaRequired),
  }).superRefine((data, context) => {
    if (data.method === "email") {
      const emailResult = z.string().trim().toLowerCase().email(t.errInvalidEmail)
        .safeParse(data.email ?? "");
      if (!emailResult.success) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: t.errInvalidEmail,
        });
      }
    } else if (!data.phone || data.phone.trim().length < 8) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: t.errInvalidPhone,
      });
    }

    if (data.confirmPassword && data.password !== data.confirmPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: t.errPasswordMismatch,
      });
    }
  });
  type RegisterForm = z.infer<typeof registerSchema>;
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    shouldUnregister: true,
    defaultValues: {
      method: "email",
      fullName: "",
      email: "",
      phone: "",
      country: DEFAULT_AUTH_COUNTRY_CODE,
      password: "",
      confirmPassword: "",
      transactionPassword: "",
      invitationCode: refCode,
      captchaCode: "",
    },
  });
  const { data: captcha, refetch: refreshCaptcha } = useQuery<CaptchaResponse>({
    queryKey: ["/api/auth/captcha"],
    queryFn: async () => {
      const response = await fetch("/api/auth/captcha", { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("Impossible de charger le code de vérification");
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const selectedCountry = form.watch("country");
  const passwordValue = form.watch("password") ?? "";
  const transactionPasswordValue = form.watch("transactionPassword") ?? "";
  const countryData = countries.find(country => country.code === selectedCountry);

  function changeRegistrationMethod(method: AuthMethod) {
    setRegistrationMethod(method);
    setCountryModalOpen(false);
    form.clearErrors(["email", "phone"]);
    form.unregister(method === "email" ? "phone" : "email");
    form.setValue("method", method, { shouldDirty: false, shouldValidate: false });
  }

  useEffect(() => {
    if (countries.length === 0 || countries.some(country => country.code === selectedCountry)) return;
    const defaultCountry = countries.find(country => country.code === DEFAULT_AUTH_COUNTRY_CODE) ?? countries[0];
    form.setValue("country", defaultCountry.code, { shouldValidate: true });
  }, [countries, form, selectedCountry]);

  const phoneField = (
    <>
      <div className="auth-input">
        <button
          ref={countryTriggerRef}
          type="button"
          onClick={() => setCountryModalOpen(true)}
          disabled={countriesLoading || countries.length === 0}
          className="auth-country-trigger"
          aria-label={countryData
            ? `${t.selectCountry}: ${countryData.name}, +${countryData.phonePrefix}`
            : t.selectCountry}
          aria-haspopup="dialog"
          aria-expanded={countryModalOpen}
          data-testid="button-select-country"
        >
          {countryData ? `+${countryData.phonePrefix}` : "—"}
        </button>
        <input
          {...form.register("phone")}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          aria-label={t.authPhoneLabel}
          placeholder={t.authPhoneLabel}
          data-testid="input-phone"
        />
      </div>
      {!countriesLoading && (countriesError || countries.length === 0) && (
        <p className="auth-form-error" role="status">
          {countriesError ? t.errorOccurred : t.adminNoCountries}
        </p>
      )}
      {form.formState.errors.phone && <p className="auth-form-error" role="alert">{form.formState.errors.phone.message}</p>}
    </>
  );

  const emailField = (
    <>
      <div className="auth-input">
        <input
          {...form.register("email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          aria-label={t.authEmailLabel}
          placeholder={t.authEmailLabel}
          data-testid="input-email"
        />
      </div>
      {form.formState.errors.email && <p className="auth-form-error" role="alert">{form.formState.errors.email.message}</p>}
    </>
  );

  async function onSubmit(data: RegisterForm) {
    setIsLoading(true);
    try {
      const phone = data.method === "phone" ? data.phone?.trim() : undefined;
      const email = data.method === "email" ? data.email?.trim().toLowerCase() : undefined;
      await register({
        method: data.method,
        fullName: data.fullName.trim(),
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
        country: data.country,
        password: data.password,
        transactionPassword: data.transactionPassword,
        invitationCode: data.invitationCode,
        captchaCode: data.captchaCode,
      });
      toast({ title: t.successRegister, description: t.welcomeMsg });
      navigate("/");
    } catch (error: any) {
      void refreshCaptcha();
      toast({ title: error.message || t.errRegisterFailed, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthScene>
      <AuthMethodTabs
        value={registrationMethod}
        onChange={changeRegistrationMethod}
        emailLabel={t.authEmailLabel}
        phoneLabel={t.authPhoneLabel}
        groupLabel={`${t.authEmailLabel} / ${t.authPhoneLabel}`}
      />
      <form onSubmit={form.handleSubmit(onSubmit)} className="auth-form auth-register-form" noValidate>
        <input type="hidden" {...form.register("method")} />
        <input type="hidden" {...form.register("country")} />
        <div className="auth-input">
          <input
            {...form.register("fullName")}
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            aria-label={t.authFullNameLabel}
            placeholder={t.authFullNameLabel}
            data-testid="input-full-name"
          />
        </div>
        {form.formState.errors.fullName && <p className="auth-form-error" role="alert">{form.formState.errors.fullName.message}</p>}
        {registrationMethod === "email" ? emailField : phoneField}

        <div className="auth-input">
          <input
            {...form.register("password")}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            aria-label={t.authPasswordLabel}
            placeholder={t.authPasswordLabel}
            data-testid="input-password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(value => !value)}
            className="auth-reveal-button"
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>
        <PasswordStrengthIndicator value={passwordValue} />
        {form.formState.errors.password && <p className="auth-form-error" role="alert">{form.formState.errors.password.message}</p>}

        <div className="auth-input">
          <input
            {...form.register("confirmPassword")}
            type="password"
            autoComplete="new-password"
            aria-label={t.repeatPassword}
            placeholder={t.repeatPassword}
            data-testid="input-confirm-password"
          />
        </div>
        {form.formState.errors.confirmPassword && <p className="auth-form-error" role="alert">{form.formState.errors.confirmPassword.message}</p>}

        <div className="auth-input">
          <input
            {...form.register("transactionPassword")}
            type={showPin ? "text" : "password"}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            aria-label={t.authPinLabel}
            placeholder={t.authPinLabel}
            data-testid="input-transaction-password"
          />
          <button
            type="button"
            onClick={() => setShowPin(value => !value)}
            className="auth-reveal-button"
            aria-label={showPin ? "Masquer le code PIN" : "Afficher le code PIN"}
            aria-pressed={showPin}
          >
            {showPin ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>
        <PasswordStrengthIndicator value={transactionPasswordValue} />
        {form.formState.errors.transactionPassword && <p className="auth-form-error" role="alert">{form.formState.errors.transactionPassword.message}</p>}

        <div className="auth-input">
          <input
            {...form.register("invitationCode")}
            type="text"
            autoComplete="off"
            aria-label={t.referralCode}
            placeholder={t.invitationCodePlaceholder}
            data-testid="input-invitation-code"
          />
        </div>

        <div className="auth-captcha-field">
          <input
            {...form.register("captchaCode")}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={t.authCaptchaLabel}
            placeholder={t.authCaptchaLabel}
            data-testid="input-captcha"
          />
          <button
            type="button"
            className="auth-captcha-image"
            onClick={() => void refreshCaptcha()}
            aria-label="Actualiser le code de vérification"
            data-testid="button-refresh-captcha"
          >
            {captcha?.image && <img src={captcha.image} alt="Code de vérification visuel" />}
          </button>
        </div>
        {form.formState.errors.captchaCode && <p className="auth-form-error" role="alert">{form.formState.errors.captchaCode.message}</p>}

        <button
          type="submit"
          disabled={isLoading || (registrationMethod === "phone" && !countryData)}
          className="auth-submit"
          data-testid="button-register"
        >
          {isLoading ? t.registerLoading : t.registerBtn}
        </button>
      </form>

      <div className="auth-account-switch">
        <span>{t.authHasAccountPrompt}</span>
        <button type="button" onClick={() => navigate("/login")} data-testid="link-login">
          {t.loginBtn}
        </button>
      </div>
      <CountrySelector
        countries={countries}
        open={countryModalOpen}
        onClose={() => setCountryModalOpen(false)}
        onSelect={code => form.setValue("country", code, { shouldValidate: true })}
        selectedCode={selectedCountry}
        triggerRef={countryTriggerRef}
      />
    </AuthScene>
  );
}