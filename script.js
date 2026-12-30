const menuToggle = document.getElementById("menu-toggle");
const navbar = document.getElementById("navbar");

menuToggle.addEventListener("click", () => {
  const abierto = navbar.classList.toggle("active");
  menuToggle.setAttribute("aria-expanded", abierto);
  menuToggle.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
  menuToggle.textContent = abierto ? "×" : "☰";
});

document.querySelectorAll(".navbar a").forEach((link) => {
  link.addEventListener("click", () => {
    navbar.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Abrir menú");
    menuToggle.textContent = "☰";
  });
});

const shippingForm = document.getElementById("shipping-form");
const shippingResult = document.getElementById("shipping-result");
const shippingRates = {
  "correo-argentino": {
    jujuy: { 1: 9800, 3: 12000, 5: 21100, 7: 32600, 10: 32600 },
    "buenos-aires": { 1: 9100, 3: 10500, 5: 17900, 7: 27100, 10: 27100 },
    cordoba: { 1: 9100, 3: 10500, 5: 17900, 7: 27100, 10: 27100 },
    patagonia: { 1: 8400, 3: 9300, 5: 15000, 7: 22700, 10: 22700 },
  },
  "via-cargo": {
    jujuy: { 1: 21000, 3: 21000, 5: 21000, 7: 25000, 10: 25000 },
    "buenos-aires": { 1: 22000, 4: 22000, 5: 22000, 7: 24000, 10: 24000 },
    cordoba: { 1: 21000, 4: 21000, 5: 21000, 7: 25000, 10: 25000 },
    patagonia: { 1: 26000, 4: 26000, 5: 26000, 7: 33000, 10: 33000 },
  },
};
const shippingCarriers = {
  "correo-argentino": "Correo Argentino",
  "via-cargo": "Vía Cargo",
};

shippingForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(shippingForm);
  const postalCode = String(formData.get("postalCode") ?? "").trim().toUpperCase();
  const region = String(formData.get("region") ?? "");
  const carrier = String(formData.get("carrier") ?? "");
  const validPostalCode = /^([A-Z]\d{4}[A-Z]{3}|\d{4})$/.test(postalCode);
  const weightKg = getCartWeight();
  const quote = getShippingQuote(carrier, region, weightKg);
  shippingResult.hidden = false;

  if (!validPostalCode) {
    shippingResult.textContent = "Ingresá un código postal válido (4 dígitos o formato CPA).";
    return;
  }

  if (!region) {
    shippingResult.textContent = "Seleccioná una zona de destino para calcular el envío.";
    return;
  }

  if (!shippingCarriers[carrier]) {
    shippingResult.textContent = "Seleccioná una empresa de envío.";
    return;
  }

  if (weightKg === 0) {
    shippingResult.textContent = "Agregá productos al carrito para estimar el peso y el costo del envío.";
    return;
  }

  if (!quote) {
    const message = document.createElement("strong");
    message.textContent = weightKg > 10
      ? `Envío a ${postalCode}: peso estimado ${formatShippingWeight(weightKg)} kg`
      : `Vía Cargo a ${postalCode}: cotización a confirmar`;
    const note = document.createElement("small");
    note.textContent = weightKg > 10
      ? "El carrito supera los 10 kg cotizados. Coordiná el costo del envío por mensaje."
      : `El peso estimado es ${formatShippingWeight(weightKg)} kg. El precio se coordina antes de confirmar el pedido.`;
    shippingResult.replaceChildren(message, note);
    return;
  }

  const amount = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(quote.price);
  const estimate = document.createElement("strong");
  estimate.textContent = `Envío estimado por ${shippingCarriers[carrier]} a ${postalCode}: ${amount}`;
  const note = document.createElement("small");
  note.textContent = `Peso estimado: ${formatShippingWeight(weightKg)} kg. Precio calculado con el tramo de ${quote.rateWeightKg} kg; se confirma al coordinar el pedido.`;
  shippingResult.replaceChildren(estimate, note);
});

const storageKey = "las-melarias-cart-v1";
const productCards = [...document.querySelectorAll(
  '.product-card[data-product-id]:not([data-available="false"])'
)];
const products = new Map(productCards.map((card) => {
  const image = card.querySelector(".product-image img");
  return [card.dataset.productId, {
    name: card.querySelector("h4").textContent.trim(),
    category: card.querySelector(".product-type").textContent.trim(),
    detail: card.querySelector(".product-info p").textContent.trim(),
    price: Number(card.dataset.price),
    shippingWeightKg: Number(card.dataset.shippingWeightKg),
    image: image.getAttribute("src"),
    imageAlt: image.alt,
  }];
}));
const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
const cartDialog = document.getElementById("cart-dialog");
const cartTrigger = document.getElementById("cart-trigger");
const cartStatus = document.getElementById("cart-status");
const cartItems = document.getElementById("cart-items");
const checkoutItems = document.getElementById("checkout-items");
const cartView = document.getElementById("cart-view");
const checkoutView = document.getElementById("checkout-view");
const checkoutContact = document.getElementById("checkout-contact");
const checkoutWhatsapp = document.getElementById("checkout-whatsapp");
const checkoutMessageStatus = document.getElementById("checkout-message-status");
const checkoutCustomerName = document.getElementById("checkout-customer-name");
const checkoutCustomerPhone = document.getElementById("checkout-customer-phone");
const checkoutCustomerAddress = document.getElementById("checkout-customer-address");
const checkoutCustomerLocality = document.getElementById("checkout-customer-locality");
const checkoutCustomerProvince = document.getElementById("checkout-customer-province");
const checkoutCustomerError = document.getElementById("checkout-customer-error");
const checkoutPostalCode = document.getElementById("checkout-postal-code");
const checkoutRegion = document.getElementById("checkout-region");
const checkoutCarrier = document.getElementById("checkout-carrier");
const checkoutPackageWeight = document.getElementById("checkout-package-weight");
const checkoutShippingCost = document.getElementById("checkout-shipping-cost");
const checkoutTotal = document.getElementById("checkout-total");
const checkoutShippingError = document.getElementById("checkout-shipping-error");
const checkoutPayment = document.getElementById("checkout-payment");
const checkoutPaymentStatus = document.getElementById("checkout-payment-status");
let cart = loadCart();

document.querySelectorAll(".stock-notify-form").forEach((form) => {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const config = window.LAS_MELARIAS_SUPABASE_CONFIG;
    const submitButton = form.querySelector(".stock-notify-submit");
    const status = form.querySelector(".stock-notify-status");
    const emailInput = form.querySelector('input[name="email"]');
    const consentInput = form.querySelector('input[name="consent"]');
    const email = emailInput.value.trim().toLowerCase();

    if (!emailInput.validity.valid || !consentInput.checked) {
      status.textContent = "Ingresá un email válido y aceptá recibir el aviso.";
      return;
    }

    if (!config?.url || !config?.publishableKey) {
      status.textContent = "El registro de avisos todavía no está configurado. Escribinos por Instagram y te avisamos.";
      console.error("Falta configurar la conexión pública de Supabase para los avisos de stock.");
      return;
    }

    submitButton.disabled = true;
    status.textContent = "Registrando tu email…";

    try {
      const response = await fetch(
        `${config.url}/rest/v1/stock_notification_signups`,
        {
          method: "POST",
          headers: {
            apikey: config.publishableKey,
            Authorization: `Bearer ${config.publishableKey}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            product_id: form.dataset.productId,
            email,
            consent: true,
          }),
        }
      );

      if (response.status === 409) {
        status.textContent = "Ese email ya está anotado para este producto.";
        return;
      }

      if (!response.ok) {
        throw new Error(`Supabase respondió con HTTP ${response.status}.`);
      }

      form.reset();
      status.textContent = "Listo, te vamos a avisar por email cuando vuelva a haber stock.";
    } catch (error) {
      console.error("No se pudo registrar el aviso de stock.", error);
      status.textContent = "No pudimos registrar tu email. Probá de nuevo más tarde.";
    } finally {
      submitButton.disabled = false;
    }
  });
});

function loadCart() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
  } catch (error) {
    console.error("No se pudo acceder al carrito guardado en este navegador.", error);
    return {};
  }
  if (!saved) return {};

  let parsed;
  try {
    parsed = JSON.parse(saved);
  } catch (error) {
    console.error("No se pudo leer el carrito guardado.", error);
    return {};
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    console.error("El carrito guardado tiene un formato inválido.");
    return {};
  }

  const savedEntries = Object.entries(parsed);
  const validEntries = savedEntries.filter(([id, quantity]) => {
    const valid = products.has(id) && Number.isSafeInteger(quantity) && quantity > 0;
    if (!valid) console.warn("Se omitió un artículo inválido del carrito guardado.");
    return valid;
  });

  if (validEntries.length !== savedEntries.length) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(validEntries)));
    } catch (error) {
      console.error("No se pudo limpiar el carrito guardado de productos sin stock.", error);
    }
  }

  return Object.fromEntries(validEntries);
}

function saveCart() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cart));
    return true;
  } catch (error) {
    console.error("No se pudo guardar el carrito en este navegador.", error);
    cartStatus.textContent = "El carrito funciona en esta sesión, pero no se pudo guardar para la próxima visita.";
    return false;
  }
}

function getItemCount() {
  return Object.values(cart).reduce((total, quantity) => total + quantity, 0);
}

function getSubtotal() {
  return Object.entries(cart).reduce((total, [id, quantity]) => (
    total + products.get(id).price * quantity
  ), 0);
}

function getCartWeight() {
  return Object.entries(cart).reduce((total, [id, quantity]) => (
    total + (products.get(id)?.shippingWeightKg ?? 0) * quantity
  ), 0);
}

function formatShippingWeight(weightKg) {
  return Number(weightKg.toFixed(2)).toString();
}

function getShippingQuote(carrier, region, weightKg) {
  if (weightKg <= 0 || weightKg > 10) return null;
  const regionRates = shippingRates[carrier]?.[region];
  if (!regionRates) return null;

  const rateWeightKg = Object.keys(regionRates)
    .map(Number)
    .sort((a, b) => a - b)
    .find((tier) => tier >= weightKg);
  if (!rateWeightKg) return null;
  const price = regionRates[rateWeightKg];
  if (typeof price !== "number") return null;

  return {
    rateWeightKg,
    price,
  };
}

function getSelectedShipping() {
  const postalCode = checkoutPostalCode.value.trim().toUpperCase();
  const region = checkoutRegion.value;
  const carrier = checkoutCarrier.value;
  const validPostalCode = /^([A-Z]\d{4}[A-Z]{3}|\d{4})$/.test(postalCode);
  const weightKg = getCartWeight();
  const quote = getShippingQuote(carrier, region, weightKg);

  if (!validPostalCode || !region || !shippingCarriers[carrier]) return null;

  return {
    postalCode,
    region,
    regionName: checkoutRegion.selectedOptions[0].textContent,
    carrier,
    carrierName: shippingCarriers[carrier],
    weightKg,
    rateWeightKg: quote?.rateWeightKg ?? null,
    cost: quote?.price ?? null,
  };
}

function getCustomerDetails() {
  const name = checkoutCustomerName.value.trim();
  const phone = checkoutCustomerPhone.value.trim();
  const phoneDigits = phone.replace(/\D/g, "");
  const address = checkoutCustomerAddress.value.trim();
  const locality = checkoutCustomerLocality.value.trim();
  const province = checkoutCustomerProvince.value.trim();

  if (
    name.length < 2
    || phoneDigits.length < 8
    || phoneDigits.length > 15
    || address.length < 4
    || locality.length < 2
    || province.length < 2
  ) {
    return null;
  }

  return { name, phone, address, locality, province };
}

function getCheckoutValidationError() {
  if (checkoutCustomerName.value.trim().length < 2) return "Ingresá tu nombre y apellido.";
  const phoneDigits = checkoutCustomerPhone.value.replace(/\D/g, "");
  if (phoneDigits.length < 8 || phoneDigits.length > 15) return "Ingresá un teléfono válido con código de área.";
  if (checkoutCustomerAddress.value.trim().length < 4) return "Ingresá la calle y el número de la dirección.";
  if (checkoutCustomerLocality.value.trim().length < 2) return "Ingresá la localidad de entrega.";
  if (checkoutCustomerProvince.value.trim().length < 2) return "Ingresá la provincia de entrega.";
  if (!/^([A-Z]\d{4}[A-Z]{3}|\d{4})$/.test(checkoutPostalCode.value.trim().toUpperCase())) {
    return "Ingresá un código postal válido (4 dígitos o formato CPA).";
  }
  if (!checkoutRegion.value) return "Seleccioná una zona de destino.";
  if (!shippingCarriers[checkoutCarrier.value]) return "Seleccioná una empresa de envío.";
  if (getCartWeight() === 0) return "Agregá productos al carrito para calcular el peso del envío.";
  return "";
}

function showCheckoutValidationError(message) {
  const shippingError = message.includes("código postal") || message.includes("zona de destino");
  checkoutCustomerError.textContent = shippingError ? "" : message;
  checkoutShippingError.textContent = shippingError ? message : "";
  const invalidField = message.includes("código postal")
    ? checkoutPostalCode
    : message.includes("zona de destino")
      ? checkoutRegion
      : message.includes("empresa de envío")
        ? checkoutCarrier
        : checkoutView.querySelector(":invalid");
  (invalidField || checkoutPostalCode).focus();
}

async function startMercadoPagoCheckout() {
  if (Object.keys(cart).length === 0) {
    checkoutPaymentStatus.hidden = false;
    checkoutPaymentStatus.textContent = "El carrito está vacío. Agregá productos antes de pagar.";
    return;
  }

  const validationError = getCheckoutValidationError();
  if (validationError) {
    showCheckoutValidationError(validationError);
    return;
  }

  const config = window.LAS_MELARIAS_SUPABASE_CONFIG;
  if (!config?.url || !config?.publishableKey) {
    checkoutPaymentStatus.hidden = false;
    checkoutPaymentStatus.textContent = "El pago online todavía no está configurado. Escribinos para coordinar el pedido.";
    console.error("Falta configurar la conexión pública de Supabase para el checkout.");
    return;
  }

  const shipping = getSelectedShipping();
  const customer = getCustomerDetails();
  if (!shipping || !customer) {
    showCheckoutValidationError("Revisá los datos de contacto y entrega.");
    return;
  }

  if (shipping.cost === null) {
    checkoutPaymentStatus.hidden = false;
    checkoutPaymentStatus.textContent = "El carrito supera los 10 kg cotizados. Coordiná el costo del envío por mensaje antes de pagar.";
    return;
  }

  checkoutPayment.disabled = true;
  checkoutPaymentStatus.hidden = false;
  checkoutPaymentStatus.textContent = "Conectando con Mercado Pago…";
  checkoutCustomerError.textContent = "";
  checkoutShippingError.textContent = "";

  try {
    const response = await fetch(
      `${config.url}/functions/v1/create-mp-preference`,
      {
        method: "POST",
        headers: {
          apikey: config.publishableKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: Object.entries(cart).map(([id, quantity]) => ({ id, quantity })),
          shipping: {
            postalCode: shipping.postalCode,
            region: checkoutRegion.value,
            carrier: shipping.carrier,
            weightKg: shipping.weightKg,
          },
          customer,
        }),
      }
    );

    const result = await response.json();
    if (!response.ok) {
      throw new Error(
        typeof result.error === "string"
          ? result.error
          : `Supabase respondió con HTTP ${response.status}.`
      );
    }

    if (typeof result.checkoutUrl !== "string") {
      throw new Error("Mercado Pago no devolvió un enlace de pago válido.");
    }

    const checkoutUrl = new URL(result.checkoutUrl);
    const trustedHost = checkoutUrl.hostname === "mercadopago.com"
      || checkoutUrl.hostname.endsWith(".mercadopago.com")
      || checkoutUrl.hostname === "mercadopago.com.ar"
      || checkoutUrl.hostname.endsWith(".mercadopago.com.ar");
    if (checkoutUrl.protocol !== "https:" || !trustedHost) {
      throw new Error("Mercado Pago devolvió un enlace de pago no confiable.");
    }

    window.location.assign(checkoutUrl.href);
  } catch (error) {
    console.error("No se pudo iniciar el checkout de Mercado Pago.", error);
    checkoutPaymentStatus.textContent = error instanceof Error
      ? error.message
      : "No pudimos iniciar el pago. Probá de nuevo más tarde.";
  } finally {
    checkoutPayment.disabled = false;
  }
}

function buildOrderMessage() {
  const shipping = getSelectedShipping();
  const customer = getCustomerDetails();
  const lines = Object.entries(cart).map(([id, quantity]) => {
    const product = products.get(id);
    const category = product.category.toLowerCase();
    const title = product.category === "HIDROMIEL"
      ? `Hidromiel de ${product.name.toLowerCase()}`
      : `${category[0].toUpperCase()}${category.slice(1)}`;
    return `• ${quantity} × ${title} (${product.detail}) — ${currency.format(product.price * quantity)}`;
  });

  return [
    "Hola Agus, me gustaría pedirte los siguientes productos:",
    "",
    ...(customer && shipping ? [
      `Nombre: ${customer.name}`,
      `Teléfono: ${customer.phone}`,
      `Dirección: ${customer.address}, ${customer.locality}, ${customer.province}, CP ${shipping.postalCode}`,
      "",
    ] : []),
    ...lines,
    "",
    `Subtotal de productos: ${currency.format(getSubtotal())}`,
    ...(shipping ? [
      `Peso estimado del pedido: ${formatShippingWeight(shipping.weightKg)} kg`,
      `Envío por ${shipping.carrierName} (${shipping.regionName}, CP ${shipping.postalCode}): ${
        shipping.cost === null ? "a cotizar al coordinar" : `${currency.format(shipping.cost)} (tramo ${shipping.rateWeightKg} kg)`
      }`,
      ...(shipping.cost === null
        ? ["¿Me pasarías el costo del envío según el peso del pedido?"]
        : [
          `Total estimado: ${currency.format(getSubtotal() + shipping.cost)}`,
          "Entiendo que el importe final se confirma al coordinar el pedido.",
        ]),
    ] : ["¿Me pasarías el costo del envío a mi localidad?"]),
  ].join("\n");
}

function buildWhatsappUrl() {
  const phone = "5492944108036";
  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(buildOrderMessage())}`;
}

async function copyOrderMessage(message) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(message);
      return true;
    } catch (error) {
      console.warn("No se pudo copiar el pedido con el portapapeles del navegador.", error);
    }
  }

  const temporaryInput = document.createElement("textarea");
  temporaryInput.value = message;
  temporaryInput.setAttribute("readonly", "");
  temporaryInput.setAttribute("aria-hidden", "true");
  temporaryInput.style.position = "fixed";
  temporaryInput.style.opacity = "0";
  document.body.append(temporaryInput);
  temporaryInput.select();

  try {
    const copied = document.execCommand("copy");
    if (!copied) console.error("El navegador no permitió copiar el resumen del pedido.");
    return copied;
  } catch (error) {
    console.error("No se pudo copiar el resumen del pedido.", error);
    return false;
  } finally {
    temporaryInput.remove();
  }
}

function createCartItem(id, quantity, interactive) {
  const product = products.get(id);
  const item = document.createElement("li");
  item.className = "cart-item";

  const image = document.createElement("img");
  image.src = product.image;
  image.alt = product.imageAlt;
  item.append(image);

  const details = document.createElement("div");
  details.className = "cart-item-details";
  const name = document.createElement("strong");
  name.textContent = product.name;
  const description = document.createElement("span");
  description.textContent = product.detail;
  const lineTotal = document.createElement("b");
  lineTotal.textContent = currency.format(product.price * quantity);
  details.append(name, description, lineTotal);
  item.append(details);

  if (interactive) {
    const controls = document.createElement("div");
    controls.className = "quantity-controls";
    controls.setAttribute("aria-label", `Cantidad de ${product.name}`);

    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.textContent = "−";
    decrease.setAttribute("aria-label", `Quitar una unidad de ${product.name}`);
    decrease.addEventListener("click", () => updateQuantity(id, quantity - 1));

    const count = document.createElement("span");
    count.textContent = quantity;
    count.setAttribute("aria-live", "polite");

    const increase = document.createElement("button");
    increase.type = "button";
    increase.textContent = "+";
    increase.setAttribute("aria-label", `Agregar una unidad de ${product.name}`);
    increase.addEventListener("click", () => updateQuantity(id, quantity + 1));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-item";
    remove.textContent = "Quitar";
    remove.setAttribute("aria-label", `Quitar ${product.name} del carrito`);
    remove.addEventListener("click", () => updateQuantity(id, 0));
    controls.append(decrease, count, increase, remove);
    item.append(controls);
  } else {
    const quantityLabel = document.createElement("span");
    quantityLabel.className = "checkout-quantity";
    quantityLabel.textContent = `× ${quantity}`;
    item.append(quantityLabel);
  }

  return item;
}

function renderCart() {
  const entries = Object.entries(cart);
  const itemCount = getItemCount();
  const subtotal = currency.format(getSubtotal());
  const shipping = getSelectedShipping();
  const packageWeightKg = getCartWeight();

  document.getElementById("cart-count").textContent = itemCount;
  cartTrigger.setAttribute("aria-label", `Abrir carrito, ${itemCount} ${itemCount === 1 ? "producto" : "productos"}`);
  document.getElementById("cart-empty").hidden = entries.length > 0;
  document.getElementById("go-to-checkout").disabled = entries.length === 0;
  document.getElementById("cart-subtotal").textContent = subtotal;
  document.getElementById("checkout-subtotal").textContent = subtotal;
  checkoutPackageWeight.textContent = packageWeightKg > 0
    ? `${formatShippingWeight(packageWeightKg)} kg`
    : "Sin productos";
  checkoutShippingCost.textContent = !shipping
    ? "Ingresá destino"
    : shipping.cost === null
      ? "A confirmar"
      : `${currency.format(shipping.cost)} (tramo ${shipping.rateWeightKg} kg)`;
  checkoutTotal.textContent = shipping
    ? shipping.cost === null
      ? "A confirmar"
      : currency.format(getSubtotal() + shipping.cost)
    : "Ingresá destino";
  checkoutContact.setAttribute("aria-disabled", "false");
  checkoutWhatsapp.setAttribute("aria-disabled", "false");
  checkoutContact.tabIndex = 0;
  checkoutWhatsapp.tabIndex = 0;
  checkoutWhatsapp.href = entries.length > 0
    ? buildWhatsappUrl()
    : "https://api.whatsapp.com/send?phone=5492944108036";
  cartItems.replaceChildren(...entries.map(([id, quantity]) => createCartItem(id, quantity, true)));
  checkoutItems.replaceChildren(...entries.map(([id, quantity]) => createCartItem(id, quantity, false)));
}

function updateQuantity(id, quantity) {
  if (quantity > 0) {
    cart[id] = quantity;
  } else {
    delete cart[id];
  }
  saveCart();
  renderCart();
}

productCards.forEach((card) => {
  card.querySelector(".product-add").addEventListener("click", () => {
    const id = card.dataset.productId;
    cart[id] = (cart[id] || 0) + 1;
    saveCart();
    renderCart();
    cartStatus.textContent = `${products.get(id).name} agregado al carrito.`;
  });
});

cartTrigger.addEventListener("click", () => {
  cartView.hidden = false;
  checkoutView.hidden = true;
  renderCart();
  cartDialog.showModal();
});

document.getElementById("cart-close").addEventListener("click", () => {
  cartDialog.close();
  cartTrigger.focus();
});

cartDialog.addEventListener("click", (event) => {
  if (event.target === cartDialog) {
    cartDialog.close();
    cartTrigger.focus();
  }
});

document.getElementById("go-to-checkout").addEventListener("click", () => {
  cartView.hidden = true;
  checkoutView.hidden = false;
  if (!checkoutPostalCode.value && !checkoutRegion.value) {
    checkoutPostalCode.value = document.getElementById("shipping-postal-code").value.trim();
    checkoutRegion.value = document.getElementById("shipping-region").value;
    checkoutCarrier.value = document.getElementById("shipping-carrier").value;
  }
  checkoutShippingError.textContent = "";
  renderCart();
  checkoutView.querySelector(".checkout-heading").focus();
});

document.getElementById("back-to-cart").addEventListener("click", () => {
  checkoutView.hidden = true;
  cartView.hidden = false;
  document.getElementById("go-to-checkout").focus();
});

checkoutPayment.addEventListener("click", startMercadoPagoCheckout);

checkoutWhatsapp.addEventListener("click", (event) => {
  if (Object.keys(cart).length === 0) {
    event.preventDefault();
    checkoutMessageStatus.textContent = "El carrito está vacío. Agregá productos antes de consultar.";
    return;
  }

  const validationError = getCheckoutValidationError();
  if (validationError) {
    event.preventDefault();
    showCheckoutValidationError(validationError);
    return;
  }

  checkoutCustomerError.textContent = "";
  checkoutShippingError.textContent = "";
  checkoutWhatsapp.href = buildWhatsappUrl();
});

checkoutContact.addEventListener("click", async (event) => {
  if (Object.keys(cart).length === 0) {
    event.preventDefault();
    checkoutMessageStatus.textContent = "El carrito está vacío. Agregá productos antes de consultar.";
    return;
  }

  const validationError = getCheckoutValidationError();
  if (validationError) {
    event.preventDefault();
    showCheckoutValidationError(validationError);
    return;
  }

  checkoutCustomerError.textContent = "";
  checkoutShippingError.textContent = "";
  checkoutMessageStatus.textContent = "Preparando el mensaje del pedido…";
  const copied = await copyOrderMessage(buildOrderMessage());
  checkoutMessageStatus.textContent = copied
    ? "Mensaje copiado. Pegalo en el chat de Instagram y envialo."
    : "Se abrió Instagram, pero no se pudo copiar el mensaje automáticamente. Volvé al carrito para ver tu pedido.";
});

checkoutView.querySelectorAll("input, select").forEach((field) => {
  field.addEventListener("input", () => {
    checkoutCustomerError.textContent = "";
    checkoutShippingError.textContent = "";
    renderCart();

    const paymentReturn = new URLSearchParams(window.location.search).get("payment");
    const paymentReturnMessages = {
      success: "Mercado Pago informó que el pago fue aprobado. Revisá la operación en tu cuenta de Mercado Pago antes de preparar el pedido; coordinaremos el envío por WhatsApp.",
      pending: "Mercado Pago dejó el pago pendiente. Revisá su estado en tu cuenta antes de coordinar el envío.",
      failure: "El pago no se completó. Tu carrito sigue guardado y podés intentar de nuevo.",
    };
    if (paymentReturn && Object.hasOwn(paymentReturnMessages, paymentReturn)) {
      checkoutPaymentStatus.hidden = false;
      checkoutPaymentStatus.textContent = paymentReturnMessages[paymentReturn];
      cartView.hidden = true;
      checkoutView.hidden = false;
      cartDialog.showModal();
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.delete("payment");
      window.history.replaceState(null, "", returnUrl);
    }
  });
  field.addEventListener("change", () => {
    checkoutCustomerError.textContent = "";
    checkoutShippingError.textContent = "";
    renderCart();
  });
});

renderCart();
