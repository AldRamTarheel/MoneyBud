import { Configuration, PlaidApi, PlaidEnvironments } from "plaid";

/**
 * Plaid removed the Development API host in June 2024. Only Sandbox + Production API hosts exist.
 * `PLAID_ENV=development` in .env files is now treated as Sandbox for routing; you must use the
 * **Sandbox** secret from Dashboard → Keys (not a legacy “Development” label if it no longer matches).
 */
function normalizePlaidEnv(raw: string | undefined): "sandbox" | "production" {
  const e = (raw ?? "sandbox").toLowerCase();
  if (e === "production") return "production";
  return "sandbox";
}

function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  let s = value.replace(/^\uFEFF/, "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

const PLAID_BASE_PATH: Record<"sandbox" | "production", string> = {
  sandbox: PlaidEnvironments.sandbox,
  production: PlaidEnvironments.production,
};

function resolveBasePath(): string {
  return PLAID_BASE_PATH[normalizePlaidEnv(process.env.PLAID_ENV)];
}

export function getPlaidEnvDiagnostics() {
  const raw = (process.env.PLAID_ENV ?? "").trim() || "sandbox";
  const normalized = normalizePlaidEnv(process.env.PLAID_ENV);
  const clientId = cleanEnv(process.env.PLAID_CLIENT_ID);
  const secret = cleanEnv(process.env.PLAID_SECRET);
  const warnings: string[] = [];
  if (raw.toLowerCase() === "development") {
    warnings.push(
      'PLAID_ENV=development is obsolete (Plaid retired the Development environment in June 2024). Set PLAID_ENV=sandbox and paste the **Sandbox** secret from Dashboard → Team Keys, or use PLAID_ENV=production with a Production secret.'
    );
  }
  return {
    plaid_env_raw: raw,
    plaid_env_effective: normalized,
    api_host: resolveBasePath(),
    client_id_length: clientId.length,
    secret_length: secret.length,
    has_redirect_uri: !!process.env.PLAID_REDIRECT_URI?.trim(),
    warnings,
  };
}

type CachedPlaid = {
  basePath: string;
  clientId: string;
  secret: string;
  client: PlaidApi;
};

let cached: CachedPlaid | null = null;

export function getPlaidClient(): PlaidApi {
  const basePath = resolveBasePath();
  const clientId = cleanEnv(process.env.PLAID_CLIENT_ID);
  const secret = cleanEnv(process.env.PLAID_SECRET);

  if (process.env.PLAID_ENV?.toLowerCase() === "development") {
    console.warn(
      "[plaid] PLAID_ENV=development is ignored for routing (Plaid API is Sandbox or Production only). Use PLAID_ENV=sandbox with your Sandbox secret."
    );
  }

  if (
    !cached ||
    cached.basePath !== basePath ||
    cached.clientId !== clientId ||
    cached.secret !== secret
  ) {
    const configuration = new Configuration({
      basePath,
      baseOptions: {
        headers: {
          "PLAID-CLIENT-ID": clientId,
          "PLAID-SECRET": secret,
        },
      },
    });
    cached = { basePath, clientId, secret, client: new PlaidApi(configuration) };
  }
  return cached.client;
}
