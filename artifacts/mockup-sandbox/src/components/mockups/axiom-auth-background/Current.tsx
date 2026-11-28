import { Eye, Globe2 } from "lucide-react";
import "./_group.css";

export function Current() {
  return (
    <main className="auth-screen">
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

      <section className="auth-content" aria-label="Sign in to your account">
        <div className="auth-method-tabs" role="tablist" aria-label="Sign-up method">
          <button type="button" role="tab" aria-selected="false">Email address</button>
          <button className="is-active" type="button" role="tab" aria-selected="true">Phone</button>
        </div>

        <form className="auth-form auth-login-form">
          <label className="auth-input">
            <span className="auth-country-code">+1</span>
            <input aria-label="Phone number" placeholder="Phone" readOnly />
          </label>
          <label className="auth-input">
            <input aria-label="Password" placeholder="Password" readOnly />
            <Eye className="auth-reveal" size={21} aria-hidden="true" />
          </label>
          <label className="auth-remember">
            <input type="checkbox" readOnly />
            <span className="auth-remember__check" aria-hidden="true" />
            <span>Remember me</span>
          </label>
          <button className="auth-submit" type="button">Log in</button>
        </form>

        <div className="auth-account-switch">
          No account? <strong>Sign up</strong>
        </div>
      </section>

      <div className="auth-support" aria-label="Customer service">
        <img src="/__mockup/images/axiom-asian-customer-service-avatar.jpg" alt="" />
      </div>
    </main>
  );
}
