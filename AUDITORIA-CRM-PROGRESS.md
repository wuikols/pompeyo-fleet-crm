# Progreso: Auditoría completa del CRM (colores, modo día/noche, flujo de cotizaciones)

> Si estás retomando esto en una sesión nueva de Claude Code (por ejemplo porque se
> reinició el computador, se acabaron los tokens, o se llegó al límite de la sesión
> anterior), dile a Claude:
> *"Lee AUDITORIA-CRM-PROGRESS.md y sigue desde donde quedó."*
> No hace falta que vuelvas a explicar el pedido original — todo el contexto está acá.

## Qué se pidió

El día 2026-07-03/04, después de terminar las mejoras al módulo de Cotizaciones
(ver `COTIZACIONES-PROGRESS.md`, ya cerrado), el usuario pidió tres cosas:

1. **Corregir un scroll que no debía aparecer** en la fila de pestañas
   (Todas/Preliminares/Compra real/etc.) de la página Cotizaciones.
2. **Auditoría completa del CRM** sobre:
   - Consistencia de colores entre modo día y modo noche (que no haya colores de
     modo noche "filtrándose" a modo día ni viceversa).
   - Legibilidad/contraste en modo día (que los colores no cansen la vista).
3. **Corregir el flujo de envío de cotizaciones**: cuando una cotización en estado
   "Borrador" se envía de verdad al cliente, debería quedar marcada automáticamente
   como "Enviada" — hoy eso NO pasa.

Después de la auditoría, el usuario pidió explícitamente usar el skill `grilling`
("grill-me") para que Claude lo interrogue sobre el plan de corrección **antes**
de implementar nada. Ese paso todavía no se ha hecho — falta.

## Checklist

- [x] **1. Bug del scroll fantasma en las pestañas de Cotizaciones — CORREGIDO**
  - Causa: el contenedor de las pestañas (`src/app/cotizaciones/page.tsx`, la fila
    con "Todas/Preliminares/Compra real/Aprobadas/Fracasadas/Vencidas") tenía
    `overflow-x-auto` sin bloquear `overflow-y`. Por redondeo de píxeles, el
    navegador dibujaba una barra de scroll vertical fantasma sin ningún propósito.
  - Se agregó `overflow-y-hidden` a esa clase. Verificado con `tsc --noEmit` sin
    errores nuevos. **Falta la prueba visual en pantalla** (recargar y confirmar
    que ya no aparece la barra).
- [x] **2. Botones de acción de la tabla de Cotizaciones unificados en un menú "⋮"**
  (esto fue un pedido anterior, ya terminado, se menciona acá solo para que quede
  todo el historial reciente en un solo lugar). Ver detalle en la conversación
  previa; no requiere seguimiento.
- [ ] **3. Auditoría de colores / modo día-noche / contraste — BLOQUEADA, sin avance real**
  - Se lanzaron 3 agentes en paralelo (modelo Fable 5, solo investigación, sin
    tocar código):
    1. **UX Architect** — iba a auditar toda la app buscando colores hardcodeados
       que no respetan el tema (variables CSS en `src/app/globals.css`:
       `--card-bg`, `--card-border`, `--muted-text`, `--heading-text`,
       `--table-header-bg`, `--table-row-hover`, `--table-text`, `--input-bg`,
       `--input-border`, `--input-text`, `--dropdown-bg`, `--dropdown-text`,
       `--dropdown-hover-bg`).
    2. **Accessibility Auditor** — iba a calcular contraste real (fórmula WCAG)
       de las combinaciones texto/fondo en modo día, sobre todo textos "muted" y
       badges de estado con opacidad baja (`/10`, `/20`) que se ven muy pálidos
       sobre fondo blanco.
    3. **Workflow Architect** — iba a investigar y diseñar la corrección del punto 3.
  - **Los tres fallaron casi de inmediato**: la cuenta llegó a su límite de uso de
    sesión ("session limit"), que se reinicia a las **12:30 am hora de Chile**.
    No fue un error de código ni del proyecto — fue un límite de la cuenta de
    Claude. Ninguno de los tres alcanzó a producir un reporte útil (apenas
    habían empezado a leer `globals.css` y el esquema de la base de datos).
  - **Nada de esto se implementó todavía.** No se tocó ningún color, ni el CSS,
    ni el flujo de envío. Solo el bug del scroll (punto 1) está corregido.
- [ ] **4. Corrección del flujo Borrador → Enviada — SIN AVANCE (bloqueado por lo mismo)**
  - Contexto ya confirmado (esto no se perdió, quedó documentado antes de que el
    agente fallara): en `src/app/cotizaciones/page.tsx`, el botón "Enviar por
    correo" de cada cotización (dentro del menú "⋮" desde el cambio anterior) hoy
    es **puro simulacro**:
    ```tsx
    onClick={() => {
      const confirmSend = window.confirm(`¿Está seguro de que desea enviar de inmediato la cotización ${quote.folio} al correo de ${quote.client}?`);
      if (confirmSend) {
        alert(`¡Envío Exitoso! ...`);
      }
    }}
    ```
    No llama a ninguna API real, no manda ningún correo, y no cambia el estado
    en la base de datos. Falta investigar (esto es justo lo que el Workflow
    Architect no alcanzó a hacer):
    - Si ya existe algún helper de envío de correo real en `src/lib/` (el
      proyecto usa `resend` según `package.json` y `CLAUDE.md`, con
      `RESEND_API_KEY`).
    - Si se puede adjuntar el PDF ya existente (`QuotePDFPreviewModal`,
      `PrintableQuote`) al correo real.
    - Qué endpoint de API hay que crear/modificar, y si hace falta un campo
      nuevo en la base de datos (ej. `sentAt`) — **recordar que la base de
      datos de este proyecto es la de PRODUCCIÓN real**, cualquier cambio de
      esquema debe ser aditivo, no destructivo (mismo criterio ya aplicado en
      `COTIZACIONES-PROGRESS.md`).
    - Qué pasa si el cliente no tiene correo registrado o si el envío falla
      (no debe marcarse "Enviada" si en realidad no se mandó).

## Notas para retomar mañana

1. **Primero, reintentar los 3 agentes en paralelo** tal como se lanzaron
   (modelo `fable`, `run_in_background: true`, cada uno con `subagent_type`
   `UX Architect`, `Accessibility Auditor` y `Workflow Architect`
   respectivamente). Los prompts exactos que se usaron están en el historial de
   esta conversación — si esa conversación ya no está disponible, se puede
   recrear el mismo pedido usando el detalle de este archivo (secciones 3 y 4
   de arriba tienen todo el contexto necesario).
2. **Cuando los tres terminen**, juntar sus hallazgos en un solo plan de
   corrección (qué cambiar y en qué orden).
3. **Antes de implementar cualquier corrección**, usar el skill `grilling`
   ("grill-me") para que el usuario sea interrogado sobre ese plan — esto lo
   pidió explícitamente el usuario, no saltárselo.
4. Recién después de esa revisión, implementar las correcciones (colores,
   contraste, y el flujo Borrador → Enviada).
5. El servidor de prueba local sigue disponible en `http://localhost:3001`
   (puerto 3000 lo usa otra app del usuario). Puede haber quedado un proceso
   `node` colgado ocupando ese puerto de una sesión anterior — si al iniciar
   `npm run dev` da error `EADDRINUSE`, buscar y cerrar ese proceso primero
   (`Get-NetTCPConnection -LocalPort 3001` en PowerShell) antes de reintentar.
