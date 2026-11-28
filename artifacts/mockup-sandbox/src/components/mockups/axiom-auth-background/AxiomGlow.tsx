import { Eye, Globe2 } from "lucide-react";
import "./_group.css";

export function AxiomGlow() {
  return (
    <main className="auth-screen axiom-glow">
      <button className="auth-language" type="button" aria-label="Language: English">
        <Globe2 size={19} aria-hidden="true" />
        <span>English</span>
      </button>

      <header className="auth-brand" aria-label="Axiom Group">
        <img
          className="auth-brand__logo"
          src="/__mockup/images/axiom-group-logo-transparent.png"
          alt="Axiom Group"
        />
      </header>

      <section className="auth-content" aria-label="Create an account">
        <div className="auth-method-tabs" role="tablist" aria-label="Sign-up method">
          <button className="is-active" type="button" role="tab" aria-selected="true">Email address</button>
          <button type="button" role="tab" aria-selected="false">Phone</button>
        </div>

        <form className="auth-form">
          <label className="auth-input">
            <input aria-label="Full name" placeholder="Full name" readOnly />
          </label>
          <label className="auth-input">
            <input aria-label="Email address" placeholder="Email address" readOnly />
          </label>
          <label className="auth-input">
            <input aria-label="Password" placeholder="Password" readOnly />
            <Eye className="auth-reveal" size={21} aria-hidden="true" />
          </label>
          <label className="auth-input">
            <input aria-label="Repeat password" placeholder="Repeat password" readOnly />
          </label>
          <label className="auth-input">
            <input aria-label="Security PIN" placeholder="Security PIN" readOnly />
            <Eye className="auth-reveal" size={21} aria-hidden="true" />
          </label>
          <label className="auth-input">
            <input aria-label="Invitation code" placeholder="Please enter the invitation code" readOnly />
          </label>
          <div className="auth-captcha-field">
            <input aria-label="Verification code" placeholder="Code" readOnly />
            <span className="auth-captcha-image" aria-label="Sample CAPTCHA">Fjrs</span>
          </div>
          <button className="auth-submit" type="button">Sign up</button>
        </form>

        <div className="auth-account-switch">
          Already have an account? <strong>Log in</strong>
        </div>
      </section>

      <div className="auth-support" aria-label="Customer service">
        <img src="/__mockup/images/axiom-asian-customer-service-avatar.jpg" alt="" />
      </div>
    </main>
  );
}
