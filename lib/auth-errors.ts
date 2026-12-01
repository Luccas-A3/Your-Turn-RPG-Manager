interface BetterAuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

const ERROR_BY_CODE: Record<string, string> = {
  USER_ALREADY_EXISTS: "Este e-mail já está cadastrado. Tente entrar ou use outro e-mail.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Este e-mail já está cadastrado. Tente entrar ou use outro e-mail.",
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha inválidos.",
  INVALID_EMAIL: "Informe um endereço de e-mail válido.",
  PASSWORD_TOO_SHORT: "A senha deve ter pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha é muito longa.",
  USER_NOT_FOUND: "Nenhuma conta encontrada com este e-mail.",
  EMAIL_NOT_VERIFIED: "Seu e-mail ainda não foi verificado.",
  CREDENTIAL_ACCOUNT_NOT_FOUND: "E-mail ou senha inválidos.",
  TOO_MANY_REQUESTS: "Muitas tentativas seguidas. Aguarde um instante e tente novamente.",
};

export function translateAuthError(
  err: BetterAuthErrorLike | null | undefined,
  fallback = "Ocorreu um erro. Tente novamente."
): string {
  if (!err) return fallback;

  const code = (err.code || "").toUpperCase().trim();
  if (code && ERROR_BY_CODE[code]) {
    return ERROR_BY_CODE[code];
  }

  const msg = (err.message || "").toLowerCase();

  if (msg.includes("already exists") || msg.includes("use another email")) {
    return "Este e-mail já está cadastrado. Tente entrar ou use outro e-mail.";
  }
  if (msg.includes("invalid email or password") || msg.includes("invalid credentials")) {
    return "E-mail ou senha inválidos.";
  }
  if (msg.includes("invalid email")) {
    return "Informe um endereço de e-mail válido.";
  }
  if (msg.includes("password") && (msg.includes("short") || msg.includes("least"))) {
    return "A senha deve ter pelo menos 8 caracteres.";
  }
  if (msg.includes("password") && msg.includes("long")) {
    return "A senha é muito longa.";
  }
  if (msg.includes("user not found")) {
    return "Nenhuma conta encontrada com este e-mail.";
  }
  if (msg.includes("too many requests")) {
    return "Muitas tentativas seguidas. Aguarde um instante e tente novamente.";
  }

  return fallback;
}