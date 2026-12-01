"use client";

import { useState, FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { translateAuthError } from "@/lib/auth-errors";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Preencha o campo de e-mail.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Informe um endereço de e-mail válido.");
      return;
    }
    if (!password) {
      setError("Preencha o campo de senha.");
      return;
    }

    setLoading(true);

    try {
      const { error: signInError } = await authClient.signIn.email({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(translateAuthError(signInError, "E-mail ou senha inválidos."));
        return;
      }

      await authClient.getSession();
      window.location.assign("/dashboard");
    } catch {
      setError("Erro de conexão ao tentar entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitLayout
      switchHref="/register"
      switchLabel="Ainda não tenho uma conta"
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <input
          type="email"
          className="auth-pill-input"
          placeholder="E-mail"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
        />
        <input
          type="password"
          className="auth-pill-input"
          placeholder="Senha"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError("");
          }}
        />

        {error && (
          <p
            className="auth-error"
            role="alert"
            style={{
              color: "#ff6b6b",
              fontSize: "0.86rem",
              fontWeight: 500,
              margin: "2px 0 4px",
              textAlign: "center",
            }}
          >
            {error}
          </p>
        )}

        <button type="submit" className="auth-submit-btn" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </AuthSplitLayout>
  );
}