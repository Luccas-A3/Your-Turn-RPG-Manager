"use client";

import { useState, FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error: signUpError } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (signUpError) {
        setError(signUpError.message || "Não foi possível criar a conta.");
        return;
      }

      await authClient.getSession();
      window.location.assign("/dashboard");
    } catch {
      setError("Erro de conexão ao criar conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitLayout
      switchHref="/login"
      switchLabel="Já tenho uma conta"
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="auth-pill-input"
          placeholder="Nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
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
          {loading ? "Criando..." : "Cadastrar"}
        </button>
      </form>
    </AuthSplitLayout>
  );
}