"use client";

import Link from "next/link";
import { ReactNode } from "react";
import "@/styles/auth-split.css";

interface AuthSplitLayoutProps {
  children: ReactNode;
  switchHref: string;
  switchLabel: string;
}

const SITE_FEATURES = [
  {
    title: "Campanhas como Mestre ou Player",
    description:
      "Crie suas mesas, defina o sistema de RPG e gerencie quem participa da aventura.",
  },
  {
    title: "Fichas e Personagens do Grupo",
    description:
      "Organize personagens, classes, níveis e jogadores responsáveis em um só lugar.",
  },
  {
    title: "Agenda e Notas de Sessão",
    description:
      "Marque as próximas sessões e mantenha o histórico completo de cada encontro.",
  },
  {
    title: "Amigos e Convites Rápidos",
    description:
      "Adicione amigos pelo perfil e envie convites de campanha com apenas um clique.",
  },
];

export function AuthSplitLayout({
  children,
  switchHref,
  switchLabel,
}: AuthSplitLayoutProps) {
  return (
    <div className="auth-wrapper">
      <div className="auth-split-grid">
        {/* Card Esquerdo: d20 no canto + funcionalidades do site */}
        <section className="auth-card" aria-label="Funcionalidades do Your Turn RPG">
          <img
            src="/images/your-turn-dice.png"
            alt=""
            aria-hidden="true"
            className="auth-d20-badge"
          />

          <h2 className="auth-features-title">O que você faz aqui</h2>

          <ul className="auth-features-list">
            {SITE_FEATURES.map((feat) => (
              <li key={feat.title} className="auth-feature-item">
                <strong>{feat.title}</strong>
                <span>{feat.description}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Card Direito: Logo YOUR TURN + Formulário */}
        <section className="auth-card auth-form-card">
          <div className="auth-logo-wrap">
            <img
              src="/images/your-turn-logo-title.png"
              alt="Your Turn RPG"
              className="auth-logo-img"
            />
          </div>

          {children}

          <Link href={switchHref} className="auth-switch-link">
            {switchLabel}
          </Link>
        </section>
      </div>
    </div>
  );
}