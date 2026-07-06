# Progreso: Mejoras al módulo de Cotizaciones

> **Este archivo se actualiza solo, en cada paso, mientras se programa esta funcionalidad.**
> Si estás retomando esto en una sesión nueva de Claude Code (por ejemplo porque se
> reinició el computador o se acabaron los tokens de la sesión anterior), dile a Claude:
> *"Lee COTIZACIONES-PROGRESS.md y el plan en C:\Users\mayko\.claude\plans\stateless-forging-reddy.md, y sigue desde donde quedó."*
> No hace falta que vuelvas a explicar el pedido original — todo el contexto está acá.

## Dónde está el plan completo

El plan técnico detallado y aprobado está en:
`C:\Users\mayko\.claude\plans\stateless-forging-reddy.md`

(Ese archivo explica en palabras simples el "por qué" de cada cambio y el detalle técnico de cada paso.)

## Dato importante confirmado

La base de datos de este proyecto (`fleet-crm/.env`, Supabase Postgres) **es la base de datos real de producción**, no una de pruebas. Cualquier cambio a la base de datos debe revisarse con cuidado antes de aplicarse (esto ya se tuvo en cuenta en los pasos hechos hasta ahora).

## Checklist de los 11 pasos

- [x] **1. Cambio de esquema de base de datos** (`prisma/schema.prisma`) — TERMINADO
  - Se agregaron `Quote.active`, `Quote.replacedAt`, `Quote.replacedByQuoteId`, `QuoteProject.estimatedPurchaseMonth`, `QuoteProject.estimatedPurchaseYear`, y se quitó la regla vieja `@@unique([projectId, kind])`.
  - Se revisó el SQL exacto antes de aplicarlo (con `prisma migrate diff`) y se confirmó que era seguro (solo agrega columnas, no borra nada).
  - Aplicado con éxito a la base de datos real (`npm run db:push`), sin errores. Todas las cotizaciones existentes quedaron automáticamente como `active: true`.
- [x] **2. Extraer la calculadora de precios** a `src/lib/calculadora.ts` — TERMINADO
  - Se crearon las funciones `getTopeRed`, `computeDefaultStateValues` y `computeBestPricing`, copiando exactamente la matemática que antes vivía solo dentro de `CalculadoraModal.tsx`.
  - `CalculadoraModal.tsx` ahora llama a esas funciones en vez de tener la matemática repetida adentro. Se verificó con `tsc`/`eslint` que no se rompió nada y que no aparecieron errores nuevos (los errores de lint que salen son todos preexistentes, no los introdujo este cambio).
  - Se probaron las funciones nuevas con datos de ejemplo (fuera del navegador) y los números calculados tienen sentido.
  - **Pendiente para más adelante**: falta la prueba final "de verdad" abriendo el sistema en el navegador y comparando una cotización real antes/después — se recomienda hacerla antes de dar por 100% cerrado este paso, aunque el riesgo ya es bajo.
- [x] **3. Helper de búsqueda de precios por mes** (`src/lib/priceLookup.ts`) — TERMINADO
  - Se creó `resolvePriceEntry()` con la misma búsqueda exacta→parcial→aproximada de antes, más un parámetro opcional de mes/año.
  - `src/app/api/price-lists/lookup/route.ts` ahora usa este helper (mismo comportamiento).
  - Probado contra la base de datos real (solo lectura): encuentra bien las coincidencias exactas y también el resguardo cuando el nombre no calza exacto.
- [x] **4. Arreglar conteo de pestañas** + mostrar solo la cotización activa por proyecto — TERMINADO
  - `src/app/api/quote-projects/route.ts` y `.../[id]/route.ts`: ahora solo traen la cotización ACTIVA de cada proyecto (`where: { active: true }`), así las reemplazadas por una recotización quedan ocultas automáticamente en toda la app.
  - `src/app/api/quotes/[id]/generate-final/route.ts`: se agregó una validación para no generar una FINAL desde una preliminar ya reemplazada.
  - `src/app/cotizaciones/page.tsx`: el conteo de cada pestaña ahora usa el mismo filtro que la tabla (buscador + fechas + vendedor), sin el filtro de estado — así cada pestaña refleja correctamente al vendedor/fechas elegidos.
  - Probado contra la base de datos real (solo lectura): el filtro de "solo activas" funciona bien (111 de 111 cotizaciones existentes siguen activas, como corresponde).
  - **Importante — falta probar en pantalla**: no pude iniciar sesión en el sistema local (localhost:3001) para hacer clic y ver los números de las pestañas cambiar en vivo, porque no tenías una clave que funcionara ahí. Si quieres verificarlo visualmente, dime cuando tengas una clave de acceso válida y lo probamos juntos.
- [x] **5. Separar el cuadro de "Fracasar"** en componente reutilizable (`src/components/FracasarReasonModal.tsx`) — TERMINADO
  - Se sacó el cuadro que pide el motivo (antes vivía solo dentro de `QuoteProjectEditor.tsx`) a su propio componente, para poder usarlo también desde el aviso flotante más adelante.
  - `QuoteProjectEditor.tsx` ahora usa este componente nuevo — se verificó que no cambió nada (mismo número exacto de advertencias de lint antes y después).
- [x] **6. Endpoint "Recotizar"** (`POST /api/quotes/[id]/recotizar`) — TERMINADO
  - Crea una cotización preliminar nueva copiando los vehículos, marca la vieja como reemplazada (`active:false`), e intenta usar el precio del mes siguiente.
  - **Probado de punta a punta con datos desechables** (creados y borrados automáticamente, sin tocar clientes reales):
    - Caso "no hay precio nuevo todavía" (el más común, porque la lista de precios recién llega el día 1 de cada mes): quedó en "Pendiente de precios" con los valores anteriores, tal como se acordó. ✅
    - Caso "sí hay precio nuevo": se recalculó correctamente con los montos nuevos y quedó en estado normal, lista para revisar. ✅
    - En ambos casos, la cotización vieja quedó bien marcada como reemplazada, apuntando a la nueva. ✅
- [x] **7. Recálculo automático** al subir la lista de precios mensual — TERMINADO
  - Nuevo `src/lib/recalcPendingQuotes.ts`: cuando se sube una lista de precios, revisa las cotizaciones "Pendiente de precios" de esas marcas y las recalcula si ya todos sus vehículos tienen precio.
  - Se avisa al vendedor dueño cuando su cotización queda resuelta ("revísala antes de enviarla").
  - Mientras una cotización está "Pendiente de precios", ya no se puede editar a mano (para que el recálculo automático no pise cambios).
  - **Probado de punta a punta** con datos desechables: se queda esperando cuando falta el precio, y se resuelve sola (pasa a "Vigente"/borrador con los montos recalculados) apenas aparece el precio nuevo. ✅
- [x] **8. Preferencias de notificación** (nueva opción "Cotización por vencer" en Configuración) — TERMINADO
  - Se agregó `quoteExpiring` a `src/lib/notifications.ts` y a la pantalla de Configuración › Notificaciones (con su descripción), siguiendo el mismo patrón que las demás opciones.
- [x] **9. Aviso automático (cron)** de cotización por vencer, 1-2 días antes — TERMINADO
  - Se agregó al cron diario que ya existe (`src/app/api/notifications/cron/route.ts`) — no se creó un cron nuevo aparte, para no arriesgar límites de plan de Vercel.
  - Nuevo `src/lib/quoteExpiry.ts`: calcula la fecha real de vencimiento (usa `validUntil` si existe, si no fin de mes), compartida entre el cron y la tabla.
  - **Probado de punta a punta** con datos desechables (usuario, cliente y cotización de prueba, todo borrado al final): el aviso se crea correctamente con el texto "vence en 1 día", y si el cron corre dos veces NO duplica el aviso. ✅
- [x] **10. Botones Recotizar/Fracasar** en el aviso flotante (campanita) — TERMINADO (falta probar en pantalla)
  - `Header.tsx`: el aviso flotante ahora muestra dos botones (solo para avisos de tipo "cotización por vencer"): Recotizar (llama al endpoint del paso 6) y Fracasar (abre el cuadro de motivo reutilizable del paso 5).
  - El cuadro de "Fracasar" se muestra independiente del aviso, para que no desaparezca si el aviso se autocierra a los 10 segundos mientras el vendedor está escribiendo el motivo.
  - Verificado con `tsc`/`eslint` (mismo número exacto de advertencias que antes) y confirmado que la API de notificaciones sí entrega el dato que el botón "Recotizar" necesita (`entityId`).
  - **Falta probar en pantalla** (hacer clic de verdad): no tengo forma de iniciar sesión en el sistema local todavía. Cuando tengas acceso, conviene generar un aviso de prueba y probar ambos botones.
- [x] **11. Campo "Mes estimado de compra"** + tarjetas de resumen arriba de la tabla — TERMINADO
  - Al crear un proyecto nuevo (`ProjectNameModal.tsx`), el vendedor puede elegir opcionalmente el mes/año en que estima que el cliente comprará.
  - En la página de Cotizaciones aparecen tarjetas arriba de la tabla ("Julio 2026: 3 clientes propensos", etc.), calculadas sobre los mismos filtros de vendedor/fecha/buscador/estado ya aplicados. Un cliente con 2 proyectos en meses distintos cuenta en ambos. Hacer clic en una tarjeta filtra la tabla a ese mes.
  - Probado de punta a punta (dato de prueba desechable): se guarda y se lee bien desde la API. ✅
  - **Nota / pendiente menor**: por ahora el mes estimado solo se puede definir al CREAR el proyecto — no dejé una pantalla para editarlo después en un proyecto ya existente, porque no había ningún lugar parecido ya armado para copiar el patrón, y agregarlo bien habría alargado mucho esta sesión. Si te hace falta poder editarlo después, dime y lo agregamos aparte.

## Notas para retomar

- **Los 11 pasos del plan quedaron terminados y probados con datos desechables** (creados y borrados automáticamente contra la base de datos real, sin tocar clientes ni cotizaciones reales).
- **Se agregó algo que no estaba en el plan original** (a pedido tuyo, después de que preguntaste qué pasaba con las cotizaciones YA vencidas): antes, "Recotizar" solo se podía usar reaccionando al aviso 1-2 días antes de vencer — si no se alcanzaba a hacer clic a tiempo, la cotización quedaba "atascada" en Vencida sin forma de recotizarla desde la pantalla. Ahora hay un botón **"Recotizar" directo en la tabla de Cotizaciones** (ícono de flechas circulares), visible en cualquier fila marcada como "Vencida". Probado con una cotización de prueba con fecha de hace 2 meses (claramente vencida, no solo "por vencer") — funciona igual de bien. ✅
- Tu clave de acceso local quedó restablecida (te la pasé por el chat) — con eso ya se puede probar todo en pantalla. Puntos concretos a revisar:
  1. Elegir un vendedor + un rango de fechas en Cotizaciones y confirmar que los números de las pestañas cambian bien.
  2. Ver las tarjetas de "clientes propensos a comprar" y hacer clic en una para filtrar la tabla.
  3. Crear un proyecto nuevo y probar el campo "mes estimado de compra".
  4. Probar el botón "Recotizar" nuevo en una fila marcada "Vencida" en la tabla.
  5. Probar los botones "Recotizar" y "Fracasar" en un aviso real de "cotización por vencer" (se puede forzar poniéndole a una cotización un `validUntil` de mañana).
  6. Confirmar que el nuevo interruptor "Cotización por vencer" aparece en Configuración › Notificaciones.
- Hay un servidor de prueba corriendo en segundo plano en `http://localhost:3001` (no toca el que ya tenías en el puerto 3000).
- **Recordatorio de seguridad**: cambia la contraseña temporal que te di apenas puedas entrar (Configuración), porque es la misma clave que usas en producción.
