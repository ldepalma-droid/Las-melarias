# Configurar pagos con Mercado Pago

El checkout usa Mercado Pago Checkout Pro. La página envía al backend solo los productos, el destino, la empresa de envío seleccionada y los datos de entrega. Supabase valida productos, precios y envío, y crea la preferencia con el Access Token privado. El cliente completa su email y paga en Mercado Pago; el estado final se revisa manualmente en la cuenta vendedora antes de preparar el pedido.

## 1. Crear la aplicación vendedora

1. Iniciá sesión o creá una cuenta de vendedor en [Mercado Pago](https://www.mercadopago.com.ar/).
2. Desde [Mercado Pago Developers](https://www.mercadopago.com.ar/developers/panel), creá una aplicación para integrar pagos con Checkout Pro.
3. Empezá con las credenciales de prueba de la aplicación. No pegues el Access Token en el sitio, GitHub ni en el chat.

## 2. Guardar la credencial privada

En Supabase, abrí **Edge Functions → Secrets** y guardá el Access Token de prueba con este nombre exacto:

- `MERCADOPAGO_ACCESS_TOKEN`

La función `create-mp-preference` debe estar desplegada en el proyecto `hmzwbdtltjhwdeewsdsu`. Al terminar las pruebas, reemplazá el secreto por el Access Token de producción. Nunca uses ese token en `supabase-config.js` ni en código que se publique en GitHub.

## 3. Probar y publicar

Probá el checkout con un usuario y medio de pago de prueba siguiendo las instrucciones oficiales de Mercado Pago. Confirmá que la preferencia incluya productos y envío estimado, que el checkout abra en modo prueba y que la vuelta al sitio muestre el resultado.

Publicá juntos `index.html`, `script.js`, `style.css` y `supabase-config.js` en GitHub Pages o Netlify para que el sitio pueda invocar la función. Si cambiás el dominio, agregá su origen a `allowedOrigins` y actualizá `siteUrl` en `supabase/functions/create-mp-preference/index.ts`; después, volvé a desplegar la función.

## 4. Pasar a producción

Cuando la cuenta y la aplicación estén habilitadas para cobrar, cambiá `MERCADOPAGO_ACCESS_TOKEN` por el token de producción en **Supabase → Edge Functions → Secrets** y probá una compra real de bajo importe. Los pagos aprobados deben verificarse en el panel de Mercado Pago antes de preparar el pedido. La página no confirma pagos por su cuenta.

El selector permite elegir Correo Argentino o Vía Cargo. El peso estimado se calcula como 1 kg por cada miel de 500 g, 2 kg por cada miel de 1.000 g y 0,75 kg por cada hidromiel. Para cada empresa y zona se cobra el siguiente tramo cotizado disponible. Las tarifas son estimativas para destinos de referencia y no garantizan el precio para todos los códigos postales.

### Referencias cotizadas de Vía Cargo

Cotizador oficial, origen Junín de los Andes (CP 8371), un bulto de 30 × 20 × 20 cm, valor declarado de $100.000, pago en origen y modalidad despacho en agencia / entrega en agencia. Los valores son informativos y pueden variar con el peso y las medidas reales.

| Destino de referencia | 1 kg | 3 kg | 4 kg | 5 kg | 7 kg | 10 kg |
|---|---:|---:|---:|---:|---:|---:|
| Jujuy (CP 4600) | $21.000 | $21.000 | Sin cotización | $21.000 | $25.000 | $25.000 |
| CABA (CP 1000) | $22.000 | Sin cotización | $22.000 | $22.000 | $24.000 | $24.000 |
| Córdoba (CP 5000) | $21.000 | Sin cotización | $21.000 | $21.000 | $25.000 | $25.000 |
| Bariloche (CP 8400) | $26.000 | Sin cotización | $26.000 | $26.000 | $33.000 | $33.000 |

Para estimar pesos que no aparecen en la tabla de cada destino se usa el siguiente peso cotizado disponible. Por ejemplo, Vía Cargo a CABA, Córdoba y Bariloche usa el precio de 4 kg para pedidos estimados de más de 1 y hasta 4 kg; en Jujuy, donde se cotizó 3 kg, se usa ese tramo hasta 3 kg y después el de 5 kg. Los pedidos de más de 10 kg se coordinan por mensaje y no se cobran desde la página.

Correo Argentino también se estima por zona (Jujuy, CABA, Córdoba como referencia para centro/resto y Bariloche como referencia para Patagonia), usando los tramos cotizados de 1, 3, 5, 7 y 10 kg. Confirmá la tarifa y la entrega con el cliente antes de preparar el pedido.
