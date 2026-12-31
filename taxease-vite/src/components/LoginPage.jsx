import { useState } from "react";
import "./LoginPage.css";

const DEMO_PASSWORD = "P@$$w0rd";

function LoginPage({ onLogin }) {
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    if (formData.get("password") !== DEMO_PASSWORD) {
      setMessage("That password does not match the given password.");
      return;
    }

    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const query = new URLSearchParams({ email });

    if (typeof email !== "string") {
      setMessage("Enter a valid email address.");
      return;
    }

    setIsLoading(true);
    setMessage("");

    try {
      const [taxpayerResponse, documentResponse] = await Promise.all([
        fetch(`http://127.0.0.1:8000/taxpayers?${query}`),
        fetch(`http://127.0.0.1:8000/document?${query}`),
      ]);

      if (!taxpayerResponse.ok || !documentResponse.ok) {
        throw new Error("A taxpayer API request failed.");
      }

      const [taxpayerRows, documents] = await Promise.all([
        taxpayerResponse.json(),
        documentResponse.json(),
      ]);

      if (!Array.isArray(taxpayerRows) || taxpayerRows.length === 0) {
        setMessage("No taxpayer record was found.");
        return;
      }
      if (!Array.isArray(documents)) {
        throw new Error("The documents API returned an unexpected response.");
      }

      const latestExtractedDocument = documents.find(
        (document) =>
          document.document_type === "FORM_16" ||
          document.document_type === "FORM_26AS",
      );
      let extractedFields = null;
      if (latestExtractedDocument) {
        const fieldsResponse = await fetch(
          `http://127.0.0.1:8000/documents/${latestExtractedDocument.document_id}/extracted-fields`,
        );
        if (!fieldsResponse.ok) {
          throw new Error("The extracted document fields could not be loaded.");
        }
        extractedFields = await fieldsResponse.json();
        if (!Array.isArray(extractedFields)) {
          throw new Error("The extracted fields API returned an unexpected response.");
        }
      }

      onLogin({
        email,
        taxpayer: taxpayerRows[0],
        documents,
        extractedFields,
      });
    } catch (error) {
      console.error("Could not load taxpayer data:", error);
      setMessage(
        "Could not load taxpayer data. Check that the API and database are running.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-heading">
        <a className="brand brand-dark" href="/" aria-label="TaxEase home">
          <span className="brand-mark" aria-hidden="true">
            T
          </span>
          <span>TaxEase AI</span>
        </a>

        <div className="login-content">
          <p className="eyebrow">WELCOME BACK</p>
          <h1 id="login-heading">Good to see you again.</h1>
          <p className="login-intro">
            Sign in to pick up right where you left off.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />

            <div className="password-heading">
              <label htmlFor="password">Password</label>
              <button
                className="text-button"
                type="button"
                onClick={() =>
                  setMessage("Password recovery is not connected yet.")
                }
              >
                Forgot password?
              </button>
            </div>
            <div className="password-field">
              <input
                id="password"
                name="password"
                defaultValue={DEMO_PASSWORD}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
              />
              <button
                className="show-password"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((isVisible) => !isVisible)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <label className="remember-option" htmlFor="remember">
              <input id="remember" name="remember" type="checkbox" />
              <span>Remember me</span>
            </label>

            <button
              className="sign-in-button"
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? "Loading records…" : "Sign in"}
              <span aria-hidden="true">→</span>
            </button>
            {message && (
              <p className="form-message" role="status">
                {message}
              </p>
            )}
          </form>

          <p className="signup-prompt">
            New to TaxEase?{" "}
            <button
              className="text-button"
              type="button"
              onClick={() =>
                setMessage("Account creation is not connected yet.")
              }
            >
              Create an account
            </button>
          </p>
        </div>

        <p className="login-footer">© 2026 TaxEase. All rights reserved.</p>
      </section>
      {/*
      <aside className="welcome-panel" aria-label="About TaxEase">
        <div className="welcome-decoration" aria-hidden="true">
          <div className="tax-card">
            <div className="tax-card-top">
              <span className="tax-card-dot" />
              <span className="tax-card-label">YOUR TAX SUMMARY</span>
              <span className="tax-card-menu">•••</span>
            </div>
            <span className="tax-card-caption">Estimated refund</span>
            <strong className="tax-card-amount">$2,840.00</strong>
            <span className="tax-card-status">
              <span className="status-dot" /> Looking good
            </span>
            <div className="tax-card-chart">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="floating-check" aria-hidden="true">
            ✓
          </div>
        </div>

        <div className="welcome-copy">
          <p className="eyebrow">A LITTLE LESS TAXING</p>
          <h2>Make room for what matters.</h2>
          <p>
            Keep your tax documents and filing progress together, so tax time
            feels a little more manageable.
          </p>
        </div>

        <div className="welcome-pagination" aria-hidden="true">
          <span className="active" />
          <span />
          <span />
        </div>
      </aside>
*/}
    </main>
  );
}

export default LoginPage;
