"use client";

import { useState, FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: signInError } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message || "E-mail ou senha inválidos.");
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
      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          type="email"
          className="auth-pill-input"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          className="auth-pill-input"
          placeholder="Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="auth-submit-btn" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </AuthSplitLayout>
  );
}