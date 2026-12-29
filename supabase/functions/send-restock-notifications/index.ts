import { createClient } from "npm:@supabase/supabase-js@2";

const products = new Map([
  ["miel-natural-1kg", "miel natural de 1.000 g"],
]);

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function matchesSecret(provided: string, expected: string) {
  const encoder = new TextEncoder();
  const providedBytes = encoder.encode(provided);
  const expectedBytes = encoder.encode(expected);
  let difference = providedBytes.length ^ expectedBytes.length;
  const length = Math.max(providedBytes.length, expectedBytes.length);

  for (let index = 0; index < length; index += 1) {
    difference |= (providedBytes[index] ?? 0) ^ (expectedBytes[index] ?? 0);
  }

  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const expectedSecret = Deno.env.get("RESTOCK_NOTIFY_SECRET");
  if (!expectedSecret) {
    console.error("RESTOCK_NOTIFY_SECRET is not configured.");
    return jsonResponse({ error: "Notification service is not configured." }, 503);
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const providedSecret = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (!matchesSecret(providedSecret, expectedSecret)) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }

  const productId = Reflect.get(body, "productId");
  if (typeof productId !== "string") {
    return jsonResponse({ error: "Unsupported product." }, 400);
  }

  const productName = products.get(productId);
  if (!productName) return jsonResponse({ error: "Unsupported product." }, 400);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESTOCK_FROM_EMAIL");

  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !fromEmail) {
    console.error("A required restock notification secret is missing.");
    return jsonResponse({ error: "Notification service is not configured." }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let sent = 0;
  let failed = 0;
  let offset = 0;
  const batchSize = 100;
  const signups: Array<{ id: string; email: string }> = [];

  while (true) {
    const { data: batch, error: queryError } = await supabase
      .from("stock_notification_signups")
      .select("id, email")
      .eq("product_id", productId)
      .order("created_at", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (queryError) {
      console.error("Could not retrieve stock notification signups.");
      return jsonResponse({ error: "Could not load notification signups." }, 500);
    }

    if (!batch?.length) break;
    signups.push(...batch);
    offset += batch.length;
  }

  for (const signup of signups) {
    try {
      const resendResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `restock-${productId}-${signup.id}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [signup.email],
          subject: `¡Volvió la ${productName} de Las Melarias!`,
          text: [
            `¡Buenas noticias! Ya volvió a haber ${productName} de Las Melarias.`,
            "",
            "Escribinos por Instagram para consultar disponibilidad y hacer tu pedido:",
            "https://www.instagram.com/lasmelarias/",
            "",
            "Recibiste este único aviso porque lo solicitaste en nuestro sitio.",
          ].join("\n"),
        }),
      });

      if (!resendResponse.ok) {
        failed += 1;
        console.error(`Resend rejected a restock notification (HTTP ${resendResponse.status}).`);
        continue;
      }

      const { error: deleteError } = await supabase
        .from("stock_notification_signups")
        .delete()
        .eq("id", signup.id);

      if (deleteError) {
        failed += 1;
        console.error("A restock email was sent, but its signup could not be removed.");
        continue;
      }

      sent += 1;
    } catch {
      failed += 1;
      console.error("A restock notification could not be sent.");
    }
  }

  return jsonResponse({ sent, failed }, failed > 0 ? 502 : 200);
});
