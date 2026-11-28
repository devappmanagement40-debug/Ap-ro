import { LanguagePicker } from "@/components/language-picker";
import { FloatingSupport } from "@/components/floating-support";
import authGroupLogo from "@assets/generated_images/axiom-group-logo-transparent.png";
import authBackground from "@assets/generated_images/axiom-auth-background.jpg";

export function AuthSceneBackground() {
  return (
    <div
      className="auth-screen__background"
      aria-hidden="true"
      style={{
        backgroundImage: `
          radial-gradient(ellipse at 8% 30%, rgba(19, 168, 212, .20), transparent 34%),
          radial-gradient(ellipse at 92% 64%, rgba(168, 207, 63, .18), transparent 32%),
          linear-gradient(180deg, rgba(3, 9, 22, .28) 0%, rgba(3, 9, 22, .38) 56%, rgba(3, 9, 22, .68) 100%),
          url("${authBackground}")
        `,
      }}
    />
  );
}

export function AuthBrand() {
  return (
    <header className="auth-brand" aria-label="Axiom Group">
      <img className="auth-brand__logo" src={authGroupLogo} alt="Axiom Group" />
    </header>
  );
}

export function AuthScene({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="auth-screen">
      <AuthSceneBackground />
      <LanguagePicker variant="auth" />
      <AuthBrand />
      <section className="auth-content">{children}</section>
      <FloatingSupport placement="auth" />
    </main>
  );
}