import { createClient } from "npm:@supabase/supabase-js@2";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 ? text : null;
}

function jsonResponse(body: JsonRecord, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function secureHexEquals(left: string, right: string) {
  if (!/^[\da-f]{64}$/i.test(left) || !/^[\da-f]{64}$/i.test(right)) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.toLowerCase().charCodeAt(index) ^ right.toLowerCase().charCodeAt(index);
  }
  return difference === 0;
}

async function validateMercadoPagoSignature(
  request: Request,
  paymentId: string,
  secret: string,
) {
  const signatureHeader = request.headers.get("x-signature") ?? "";
  const requestId = request.headers.get("x-request-id");
  const signatureParts = new Map<string, string>();
  for (const part of signatureHeader.split(",")) {
    const separator = part.indexOf("=");
    if (separator >= 0) {
      signatureParts.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim());
    }
  }
  const timestamp = signatureParts.get("ts");
  const providedSignature = signatureParts.get("v1");
  if (!timestamp || !providedSignature || !requestId) return false;

  const manifest = `id:${paymentId};request-id:${requestId};ts:${timestamp};`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  const expectedSignature = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return secureHexEquals(providedSignature, expectedSignature);
}

function formatAmount(value: unknown, currency: string) {
  const amount = typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(amount)) return "No disponible";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function buildOrderEmail(payment: JsonRecord, preference: JsonRecord, paymentId: string) {
  const metadata = isRecord(preference.metadata) ? preference.metadata : {};
  const payer = isRecord(preference.payer) ? preference.payer : {};
  const paymentPayer = isRecord(payment.payer) ? payment.payer : {};
  const paymentCurrency = readText(payment.currency_id);
  const currency = paymentCurrency && /^[A-Z]{3}$/.test(paymentCurrency) ? paymentCurrency : "ARS";
  const items = Array.isArray(preference.items) ? preference.items : [];
  const itemLines = items.flatMap((item) => {
    if (!isRecord(item)) return [];
    const title = readText(item.title) ?? "Producto";
    const quantity = typeof item.quantity === "number" ? item.quantity : 1;
    const unitPrice = item.unit_price;
    return [`- ${quantity} x ${title} (${formatAmount(unitPrice, currency)} c/u)`];
  });
  const payerName = [readText(payer.name), readText(payer.surname)].filter(Boolean).join(" ");
  const fullName = (readText(metadata.customer_name) ?? payerName) || "No informado";
  const deliveryLines = [
    ["Teléfono", metadata.customer_phone],
    ["Dirección", metadata.delivery_address],
    ["Localidad", metadata.delivery_locality],
    ["Provincia", metadata.delivery_province],
    ["Código postal", metadata.delivery_postal_code],
    ["Transporte", metadata.shipping_carrier],
    ["Zona estimada", metadata.shipping_region],
  ].flatMap(([label, value]) => {
    const text = readText(value);
    return text ? [`${label}: ${text}`] : [];
  });
  const approvedAt = readText(payment.date_approved);

  return [
    `Se aprobó un pago de Las Melarias.`,
    "",
    `Pago: ${paymentId}`,
    `Importe pagado: ${formatAmount(payment.transaction_amount, currency)}`,
    `Fecha de aprobación: ${approvedAt ?? "No disponible"}`,
    "",
    "Productos y envío:",
    ...(itemLines.length > 0 ? itemLines : ["- No se recibió el detalle de productos."]),
    "",
    `Cliente: ${fullName}`,
    `Email del comprador: ${readText(paymentPayer.email) ?? "No informado"}`,
    ...deliveryLines,
    "",
    "Verificá el pago en tu cuenta de Mercado Pago antes de preparar el pedido.",
  ].join("\n");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid notification body." }, 400);
  }
  if (!isRecord(body)) return jsonResponse({ error: "Invalid notification body." }, 400);

  const eventType = readText(body.type) ??
    readText(body.topic) ??
    new URL(request.url).searchParams.get("type") ??
    new URL(request.url).searchParams.get("topic");
  if (eventType !== "payment") return jsonResponse({ received: true, ignored: true });

  const url = new URL(request.url);
  const bodyData = isRecord(body.data) ? body.data : {};
  const paymentId = url.searchParams.get("data.id") ?? readText(bodyData.id);
  if (!paymentId || paymentId.length > 30 || !/^\d+$/.test(paymentId)) {
    return jsonResponse({ error: "Missing payment identifier." }, 400);
  }

  const webhookSecret = Deno.env.get("MERCADOPAGO_WEBHOOK_SECRET");
  const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER_EMAIL");
  const recipientEmail = Deno.env.get("MP_PAYMENT_NOTIFICATION_EMAIL");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (
    !webhookSecret || !accessToken || !brevoApiKey || !senderEmail ||
    !recipientEmail || !supabaseUrl || !serviceRoleKey
  ) {
    console.error("A required Mercado Pago email notification secret is missing.");
    return jsonResponse({ error: "Payment notification service is not configured." }, 503);
  }

  try {
    if (!await validateMercadoPagoSignature(request, paymentId, webhookSecret)) {
      return jsonResponse({ error: "Invalid notification signature." }, 401);
    }
  } catch (error) {
    console.error("Could not validate the Mercado Pago notification signature.", error);
    return jsonResponse({ error: "Could not validate notification." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let paymentResponse: Response;
  try {
    paymentResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch (error) {
    console.error("Could not retrieve the Mercado Pago payment.", error);
    return jsonResponse({ error: "Could not retrieve payment." }, 502);
  }
  if (!paymentResponse.ok) {
    console.error(`Mercado Pago payment lookup failed (HTTP ${paymentResponse.status}).`);
    return jsonResponse({ error: "Could not retrieve payment." }, 502);
  }

  let payment: unknown;
  try {
    payment = await paymentResponse.json();
  } catch {
    console.error("Mercado Pago returned an invalid payment response.");
    return jsonResponse({ error: "Invalid payment response." }, 502);
  }
  if (!isRecord(payment) || String(payment.id) !== paymentId) {
    console.error("Mercado Pago returned a mismatched payment.");
    return jsonResponse({ error: "Invalid payment response." }, 502);
  }
  if (payment.status !== "approved") {
    return jsonResponse({ received: true, ignored: true, status: payment.status });
  }

  const preferenceId = readText(payment.preference_id);
  if (!preferenceId) {
    console.error("The approved payment has no associated checkout preference.");
    return jsonResponse({ error: "Payment preference is unavailable." }, 502);
  }

  let preferenceResponse: Response;
  try {
    preferenceResponse = await fetch(
      `https://api.mercadopago.com/checkout/preferences/${encodeURIComponent(preferenceId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch (error) {
    console.error("Could not retrieve the Mercado Pago checkout preference.", error);
    return jsonResponse({ error: "Could not retrieve order details." }, 502);
  }
  if (!preferenceResponse.ok) {
    console.error(`Mercado Pago preference lookup failed (HTTP ${preferenceResponse.status}).`);
    return jsonResponse({ error: "Could not retrieve order details." }, 502);
  }

  let preference: unknown;
  try {
    preference = await preferenceResponse.json();
  } catch {
    console.error("Mercado Pago returned an invalid preference response.");
    return jsonResponse({ error: "Invalid order details." }, 502);
  }
  if (!isRecord(preference)) {
    console.error("Mercado Pago returned an invalid preference.");
    return jsonResponse({ error: "Invalid order details." }, 502);
  }

  const { data: claimed, error: claimError } = await supabase.rpc(
    "claim_mp_payment_email_notification",
    { target_payment_id: paymentId },
  );
  if (claimError) {
    console.error("Could not claim the payment email notification.");
    return jsonResponse({ error: "Could not claim payment notification." }, 500);
  }
  if (!claimed) return jsonResponse({ received: true, alreadyNotified: true });

  let emailResponse: Response;
  try {
    emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        sender: { name: "Las Melarias", email: senderEmail },
        to: [{ email: recipientEmail }],
        subject: `Pago aprobado - Pedido ${paymentId}`,
        textContent: buildOrderEmail(payment, preference, paymentId),
      }),
    });
  } catch (error) {
    console.error("Could not send the approved payment email.", error);
    const { error: releaseError } = await supabase
      .from("mp_payment_email_notifications")
      .update({ status: "failed" })
      .eq("payment_id", paymentId);
    if (releaseError) console.error("Could not release the payment email notification claim.");
    return jsonResponse({ error: "Could not send payment email." }, 502);
  }
  if (!emailResponse.ok) {
    console.error(`Brevo rejected the payment email (HTTP ${emailResponse.status}).`);
    const { error: releaseError } = await supabase
      .from("mp_payment_email_notifications")
      .update({ status: "failed" })
      .eq("payment_id", paymentId);
    if (releaseError) {
      console.error("Could not release the payment email notification claim.");
      return jsonResponse({ error: "Could not retry payment email." }, 500);
    }
    return jsonResponse({ error: "Could not send payment email." }, 502);
  }

  const { error: updateError } = await supabase
    .from("mp_payment_email_notifications")
    .update({ status: "sent", email_sent_at: new Date().toISOString() })
    .eq("payment_id", paymentId)
    .eq("status", "processing");

  if (updateError) {
    console.error("The email was sent, but its payment notification could not be recorded.");
    return jsonResponse({ error: "Could not record payment notification." }, 500);
  }

  return jsonResponse({ received: true, notified: true });
});
