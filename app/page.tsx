"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { NavbarWithSidebar} from "@/components/NavbarWithSidebar"

import "@/styles/dashboard.css";

const BOTTOM_PURPLE = "#241634";
const BOTTOM_PURPLE_RGB = "36, 22, 52";

const FEATURES = [
  {
    title: "Campanhas e Papéis",
    description:
      "Crie campanhas como Mestre, convide jogadores e acompanhe mesas onde você participa como Player.",
  },
  {
    title: "Personagens",
    description:
      "Cadastre personagens, classe, nível e jogador responsável para manter o grupo organizado.",
  },
  {
    title: "Sessões e Notas",
    description:
      "Agende datas, veja a próxima sessão no painel e registre tudo o que aconteceu em cada encontro.",
  },
  {
    title: "Amigos e Convites",
    description:
      "Adicione amigos, gerencie solicitações e convide pessoas para suas campanhas com praticidade.",
  },
];

export default function HomePage() {
  const { data: sessionData } = authClient.useSession();
  const isLoggedIn = Boolean(sessionData?.user);
  const ctaHref = isLoggedIn ? "/dashboard" : "/login";
  const ctaLabel = isLoggedIn ? "Ir para Minhas Campanhas" : "Entrar";

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        backgroundColor: BOTTOM_PURPLE,
        color: "#ffffff",
      }}
    >
      {/* Header */}
      <NavbarWithSidebar/>

      {/* Hero com a imagem preservando topo e base, com gradiente nas bordas */}
      <section
        style={{
          width: "100%",
          padding: "20px 16px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: "min(1400px, 93vw)",
            minHeight: "clamp(640px, 78vh, 800px)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            alignItems: "center",
            padding: "24px 20px 28px",
            backgroundImage: `
              linear-gradient(
                to bottom,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 0%,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 86%,
                rgba(${BOTTOM_PURPLE_RGB}, 0.75) 91%,
                ${BOTTOM_PURPLE} 100%
              ),
              linear-gradient(
                to right,
                ${BOTTOM_PURPLE} 0%,
                rgba(${BOTTOM_PURPLE_RGB}, 0.65) 4%,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 12%,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 88%,
                rgba(${BOTTOM_PURPLE_RGB}, 0.65) 96%,
                ${BOTTOM_PURPLE} 100%
              ),
              linear-gradient(
                to top,
                ${BOTTOM_PURPLE} 0%,
                rgba(${BOTTOM_PURPLE_RGB}, 0.65) 4%,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 12%,
                rgba(${BOTTOM_PURPLE_RGB}, 0) 88%,
                rgba(${BOTTOM_PURPLE_RGB}, 0.65) 96%,
                ${BOTTOM_PURPLE} 100%
              ),
              url("/images/your-turn-hero.png")
            `,
            backgroundSize: "cover",
            backgroundPosition: "center top",
            backgroundRepeat: "no-repeat",
          }}
        >
          
        </div>
      </section>

      {/* Seção inferior com os tópicos do site */}
      <main
        style={{
          maxWidth: "1040px",
          margin: "0 auto",
          padding: "0px 20px 80px",
          backgroundColor: BOTTOM_PURPLE,
        }}
        
      >
              <div
        style={{
          display: "flex",
          justifyContent: "center",
          marginBottom: "32px",
        }}
      >
        <Link
          href={ctaHref}
          className="fantasy-btn"
          style={{
            textAlign: "center",
            width: "280px",
            textDecoration: "none",
            padding: "13px 28px",
            fontSize: "0.95rem",
          }}
        >
          {ctaLabel}
        </Link>
      </div>
        <div style={{ marginBottom: "28px", textAlign: "center" }}>
          <h2
            style={{
              fontFamily: "var(--font-cinzel), 'Cinzel', serif",
              fontSize: "clamp(1.4rem, 3vw, 2rem)",
              color: "#F5A623",
              marginBottom: "8px",
            }}
          >
            O que você faz no Your Turn RPG
          </h2>
          <p
            style={{
              color: "rgba(255, 255, 255, 0.78)",
              maxWidth: "600px",
              margin: "0 auto",
              fontSize: "0.95rem",
              lineHeight: 1.6,
            }}
          >
            Tudo o que você precisa para preparar mesas, acompanhar aventuras e
            manter seus jogadores alinhados.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
          }}
        >
          {FEATURES.map((item) => (
            <article
              key={item.title}
              style={{
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "14px",
                padding: "20px",
              }}
            >
              <h3
                style={{
                  fontFamily: "var(--font-cinzel), 'Cinzel', serif",
                  fontSize: "1rem",
                  color: "#F5A623",
                  marginBottom: "8px",
                }}
              >
                {item.title}
              </h3>
              <p
                style={{
                  fontSize: "0.88rem",
                  lineHeight: 1.55,
                  color: "rgba(255, 255, 255, 0.82)",
                }}
              >
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}