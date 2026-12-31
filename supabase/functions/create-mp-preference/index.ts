const allowedOrigins = new Set([
  "https://ldepalma-droid.github.io",
  "https://lasmelarias.netlify.app",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);

const products = new Map([
  ["hidromiel-frambuesa", { title: "Hidromiel de frambuesa - 250 ml", price: 10000, shippingWeightKg: 0.75 }],
  ["hidromiel-naranja", { title: "Hidromiel de naranja - 250 ml", price: 10000, shippingWeightKg: 0.75 }],
  ["hidromiel-cereza", { title: "Hidromiel de cereza - 250 ml", price: 10000, shippingWeightKg: 0.75 }],
  ["miel-natural-500g", { title: "Miel natural de 500 g", price: 10000, shippingWeightKg: 1 }],
  ["miel-frutos-secos-500g", { title: "Miel con frutos secos de 500 g", price: 12000, shippingWeightKg: 1 }],
]);

const shippingRates = new Map<
  string,
  Map<string, { title: string; prices: Record<number, number> }>
>([
  ["correo-argentino", new Map([
    ["jujuy", {
      title: "Norte (referencia: Jujuy)",
      prices: { 1: 9800, 3: 12000, 5: 21100, 7: 32600, 10: 32600 },
    }],
    ["buenos-aires", {
      title: "CABA (referencia: CP 1000)",
      prices: { 1: 9100, 3: 10500, 5: 17900, 7: 27100, 10: 27100 },
    }],
    ["cordoba", {
      title: "Centro / resto (referencia: Córdoba)",
      prices: { 1: 9100, 3: 10500, 5: 17900, 7: 27100, 10: 27100 },
    }],
    ["patagonia", {
      title: "Patagonia (referencia: Bariloche)",
      prices: { 1: 8400, 3: 9300, 5: 15000, 7: 22700, 10: 22700 },
    }],
  ])],
  ["via-cargo", new Map([
    ["jujuy", {
      title: "Norte (referencia: Jujuy)",
      prices: { 1: 21000, 3: 21000, 5: 21000, 7: 25000, 10: 25000 },
    }],
    ["buenos-aires", {
      title: "CABA (referencia: CP 1000)",
      prices: { 1: 22000, 4: 22000, 5: 22000, 7: 24000, 10: 24000 },
    }],
    ["cordoba", {
      title: "Centro / resto (referencia: Córdoba)",
      prices: { 1: 21000, 4: 21000, 5: 21000, 7: 25000, 10: 25000 },
    }],
    ["patagonia", {
      title: "Patagonia (referencia: Bariloche)",
      prices: { 1: 26000, 4: 26000, 5: 26000, 7: 33000, 10: 33000 },
    }],
  ])],
]);
const siteUrl = "https://lasmelarias.netlify.app/";
const corsHeaders = {
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json",
};

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string,
) {
  const headers = new Headers(corsHeaders);
  if (allowedOrigins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigins.has(origin)) {
    return jsonResponse({ error: "Origin not allowed." }, 403, "");
  }

  if (request.method === "OPTIONS") {
    return jsonResponse({ ok: true }, 200, origin);
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, origin);
  }

  const accessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
  if (!accessToken) {
    console.error("MERCADOPAGO_ACCESS_TOKEN is not configured.");
    return jsonResponse({ error: "El pago online todavía no está configurado." }, 503, origin);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "La solicitud de pago no es válida." }, 400, origin);
  }

  if (!isRecord(body) || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 5) {
    return jsonResponse({ error: "El carrito no es válido." }, 400, origin);
  }

  const customer = isRecord(body.customer) ? body.customer : null;
  const shipping = isRecord(body.shipping) ? body.shipping : null;
  if (!customer || !shipping) {
    return jsonResponse({ error: "Faltan datos de entrega para iniciar el pago." }, 400, origin);
  }

  const name = readText(customer.name, 100);
  const phone = readText(customer.phone, 40);
  const address = readText(customer.address, 150);
  const locality = readText(customer.locality, 100);
  const province = readText(customer.province, 100);
  const postalCode = readText(shipping.postalCode, 8)?.toUpperCase();
  const regionId = readText(shipping.region, 30);
  const carrierId = readText(shipping.carrier, 30);
  const phoneDigits = phone?.replace(/\D/g, "");
  const carrierRates = carrierId ? shippingRates.get(carrierId) : undefined;
  const shippingZone = carrierRates && regionId ? carrierRates.get(regionId) : undefined;

  if (
    !name || name.length < 2
    || !phoneDigits || phoneDigits.length < 8 || phoneDigits.length > 15
    || !address || address.length < 4
    || !locality || locality.length < 2
    || !province || province.length < 2
    || !postalCode || !/^([A-Z]\d{4}[A-Z]{3}|\d{4})$/.test(postalCode)
    || !carrierRates
    || !shippingZone
  ) {
    return jsonResponse({ error: "Revisá los datos de contacto y entrega." }, 400, origin);
  }

  const quantities = new Map<string, number>();
  for (const rawItem of body.items) {
    if (
      !isRecord(rawItem)
      || typeof rawItem.id !== "string"
      || typeof rawItem.quantity !== "number"
      || !Number.isSafeInteger(rawItem.quantity)
    ) {
      return jsonResponse({ error: "El carrito contiene un producto inválido." }, 400, origin);
    }

    const product = products.get(rawItem.id);
    const quantity = rawItem.quantity;
    if (!product || quantity < 1 || quantity > 20) {
      return jsonResponse({ error: "El carrito contiene un producto inválido." }, 400, origin);
    }

    const totalQuantity = (quantities.get(rawItem.id) ?? 0) + quantity;
    if (totalQuantity > 20) {
      return jsonResponse({ error: "La cantidad de un producto supera el máximo permitido." }, 400, origin);
    }
    quantities.set(rawItem.id, totalQuantity);
  }

  const packageWeightKg = [...quantities.entries()].reduce((total, [id, quantity]) => (
    total + (products.get(id)?.shippingWeightKg ?? 0) * quantity
  ), 0);
  const rateWeightKg = Object.keys(shippingZone.prices)
    .map(Number)
    .sort((a, b) => a - b)
    .find((tier) => tier >= packageWeightKg);
  if (!rateWeightKg || packageWeightKg > 10) {
    return jsonResponse({
      error: "El pedido supera los 10 kg cotizados. Coordiná el costo del envío por mensaje antes de pagar.",
    }, 400, origin);
  }
  const shippingPrice = shippingZone.prices[rateWeightKg];
  if (typeof shippingPrice !== "number") {
    console.error("No shipping rate exists for the validated zone and weight tier.");
    return jsonResponse({ error: "No pudimos validar la tarifa de envío." }, 500, origin);
  }

  const items: Array<{
    id: string;
    title: string;
    quantity: number;
    currency_id: string;
    unit_price: number;
  }> = [];
  for (const [id, quantity] of quantities.entries()) {
    const product = products.get(id);
    if (!product) {
      console.error("A validated product was not found in the price catalog.");
      return jsonResponse({ error: "No pudimos validar los productos del pedido." }, 500, origin);
    }

    items.push({
      id,
      title: product.title,
      quantity,
      currency_id: "ARS",
      unit_price: product.price,
    });
  }
  items.push({
    id: "estimated-shipping",
    title: `Envío estimado por ${carrierId === "via-cargo" ? "Vía Cargo" : "Correo Argentino"} - ${shippingZone.title} (${rateWeightKg} kg)`,
    quantity: 1,
    currency_id: "ARS",
    unit_price: shippingPrice,
  });

  const nameParts = name.split(/\s+/);
  const payer = {
    name: nameParts[0],
    ...(nameParts.length > 1 ? { surname: nameParts.slice(1).join(" ") } : {}),
  };
  const preference = {
    items,
    payer,
    shipments: {
      receiver_address: {
        zip_code: postalCode,
        street_name: address,
        city_name: locality,
        state_name: province,
        country_name: "Argentina",
      },
    },
    back_urls: {
      success: `${siteUrl}?payment=success`,
      pending: `${siteUrl}?payment=pending`,
      failure: `${siteUrl}?payment=failure`,
    },
    auto_return: "approved",
    statement_descriptor: "LAS MELARIAS",
    metadata: {
      customer_name: name,
      customer_phone: phoneDigits,
      delivery_address: address,
      delivery_locality: locality,
      delivery_province: province,
      delivery_postal_code: postalCode,
      shipping_region: shippingZone.title,
      shipping_carrier: carrierId === "via-cargo" ? "Vía Cargo" : "Correo Argentino",
      shipping_package_weight_kg: packageWeightKg,
      shipping_rate_weight_kg: rateWeightKg,
    },
  };

  try {
    const response = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(preference),
    });

    if (!response.ok) {
      console.error(`Mercado Pago rejected preference creation (HTTP ${response.status}).`);
      return jsonResponse({ error: "No pudimos iniciar el pago. Probá de nuevo más tarde." }, 502, origin);
    }

    const result: unknown = await response.json();
    if (!isRecord(result)) {
      console.error("Mercado Pago returned an invalid preference response.");
      return jsonResponse({ error: "No pudimos iniciar el pago. Probá de nuevo más tarde." }, 502, origin);
    }

    const isTestToken = accessToken.startsWith("TEST-");
    const checkoutUrl = isTestToken ? result.sandbox_init_point : result.init_point;
    if (typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://")) {
      console.error("Mercado Pago did not return a valid checkout URL.");
      return jsonResponse({ error: "No pudimos iniciar el pago. Probá de nuevo más tarde." }, 502, origin);
    }

    return jsonResponse({ checkoutUrl }, 200, origin);
  } catch (error) {
    console.error("Could not connect to Mercado Pago.", error);
    return jsonResponse({ error: "No pudimos conectar con Mercado Pago. Probá de nuevo." }, 502, origin);
  }
});
