# Configurar pagos con Mercado Pago

El checkout usa Mercado Pago Checkout Pro. La página envía al backend solo los productos, el destino y los datos de entrega. Supabase valida productos, precios y envío, y crea la preferencia con el Access Token privado. El cliente completa su email y paga en Mercado Pago; el estado final se revisa manualmente en la cuenta vendedora antes de preparar el pedido.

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

Publicá juntos `index.html`, `script.js` y `style.css` en GitHub Pages. `supabase-config.js` también debe estar disponible junto a esos archivos para que el sitio pueda invocar la función.

## 4. Pasar a producción

Cuando la cuenta y la aplicación estén habilitadas para cobrar, cambiá `MERCADOPAGO_ACCESS_TOKEN` por el token de producción en **Supabase → Edge Functions → Secrets** y probá una compra real de bajo importe. Los pagos aprobados deben verificarse en el panel de Mercado Pago antes de preparar el pedido. La página no confirma pagos por su cuenta.

El envío cobrado es el estimado por zona que muestra la página; confirmá la entrega con el cliente después del pago.
