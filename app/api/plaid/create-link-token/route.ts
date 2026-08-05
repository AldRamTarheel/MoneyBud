import { Products, CountryCode } from "plaid";
import axios from "axios";
import { NextResponse } from "next/server";
import { formatPlaidApiError } from "@/lib/plaid-import";
import { getPlaidClient } from "@/lib/get-plaid-client";

export async function POST() {
  try {
    const plaid = getPlaidClient();
    const redirectUri = process.env.PLAID_REDIRECT_URI?.trim();
    const response = await plaid.linkTokenCreate({
      user: { client_user_id: "user_123" },
      client_name: "Finance Command",
      products: [Products.Transactions],
      country_codes: [CountryCode.Us],
      language: "en",
      ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    });

    return NextResponse.json(response.data);
  } catch (error: unknown) {
    const message = formatPlaidApiError(error);
    console.error("[create-link-token]", message);
    const status = axios.isAxiosError(error) && error.response?.status ? error.response.status : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
