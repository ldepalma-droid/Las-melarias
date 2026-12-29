# Avisos manuales de reposición

La miel natural de 1.000 g está marcada como agotada. El formulario guarda en Supabase el email de cada persona que acepta recibir un único aviso. No hace falta configurar Resend ni registrar un dominio.

## Habilitar el formulario

1. La tabla `public.stock_notification_signups` debe existir. Si todavía no ejecutaste la migración, abrí **Supabase → SQL Editor** y ejecutá `supabase/migrations/20261228010000_stock_notification_signups.sql`.
2. Publicá `supabase-config.js` junto con `index.html` y `script.js`. Contiene la URL y la clave **publishable** de Supabase, que son aptas para usarse en el sitio público. Nunca publiques una clave `service_role`.
3. Probá el formulario de la miel agotada con tu propio email. El registro correcto debe mostrar el mensaje de confirmación; un segundo intento con el mismo correo indicará que ya está anotado.

La política de la tabla permite registrar emails con consentimiento, pero no permite que visitantes lean la lista.

## Mandar el aviso cuando vuelva la miel

1. En **Supabase → SQL Editor**, ejecutá esta consulta para ver los emails anotados:

   ```sql
   select email
   from public.stock_notification_signups
   where product_id = 'miel-natural-1kg'
   order by created_at;
   ```

2. Copiá la lista y redactá un mensaje desde Gmail. Poné tu propia dirección en **Para** y a las personas anotadas en **CCO (BCC)** para que no vean las direcciones de las demás.
3. Después de enviar el aviso, eliminá esos registros desde SQL Editor:

   ```sql
   delete from public.stock_notification_signups
   where product_id = 'miel-natural-1kg';
   ```

No ejecutes el `delete` hasta haber enviado el aviso. La lista se elimina al completar el envío manual.
