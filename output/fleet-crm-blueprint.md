# Blueprint: Implementación de Sales Path Visual (Estilo Salesforce)

## 1. Visión General
Este blueprint define la arquitectura técnica y el orden de construcción para integrar un componente de "Sales Path" (Embudo Visual de Ventas) directamente dentro del módulo de Cotizaciones (`QuoteProject`) del CRM Pompeyo Flotas. El objetivo es proveer a los vendedores una guía visual clara del estado de sus negociaciones, automatizando los avances donde sea posible, pero permitiendo forzar estados manualmente.

## 2. Arquitectura de Datos (Prisma)

Se debe modificar el esquema `QuoteProject` para incluir el estado específico del pipeline.

**Archivo a modificar:** `prisma/schema.prisma`
```prisma
model QuoteProject {
  // ... campos existentes ...
  
  // NUEVO CAMPO:
  salesStage  String    @default("Contacto Inicial") // Contacto Inicial | Análisis | Cotización Enviada | Negociación | Cierre
  
  // ... resto del modelo ...
}
```

## 3. Estados y Automatización (Event-Driven)

El componente actuará de forma híbrida. Los estados avanzarán automáticamente ante eventos específicos del sistema:

| Etapa | Gatillador Automático (Trigger) |
|-------|---------------------------------|
| **Contacto Inicial** | Al crear un nuevo `QuoteProject` (Default). |
| **Análisis** | Al agregar vehículos, accesorios o condiciones a la cotización preliminar. |
| **Cotización Enviada**| Al ejecutarse con éxito el endpoint `POST /api/quotes/send-email`. |
| **Negociación** | Al registrar la primera `Minuta` vinculada a este `QuoteProject`. |
| **Cierre** | Al subir el documento PDF de la Orden de Compra (`PurchaseOrder`). |

## 4. Diseño del Componente Frontend

Se requiere un nuevo componente React (TailwindCSS) para el Path Visual.

**Archivo:** `src/components/SalesPath.tsx`
* **Estilo Visual:** Similar a los "Path" de Salesforce. Una barra horizontal con diseño de chevrons (flechas encadenadas).
* **Estados Visuales:**
  * **Completado:** Fondo verde corporativo, texto blanco, ícono de check (luces de éxito).
  * **Actual:** Fondo azul corporativo (`bg-blue-600`), texto blanco, enfatizado.
  * **Pendiente:** Fondo gris (`bg-slate-200` en claro, `bg-slate-800` en oscuro), texto silenciado.
* **Interacción Manual:** Hacer clic en un estado futuro/pasado lo selecciona visualmente, y despliega un botón secundario: *"Marcar estado actual como [Nombre]"*. Al confirmar, llama al backend para forzar la actualización.

## 5. Endpoints a Implementar/Modificar

### A. Nuevo Endpoint: Forzar Estado Manual
`PATCH /api/quote-projects/[id]/stage`
* **Body:** `{ salesStage: string }`
* **Lógica:** Actualiza el campo `salesStage` del `QuoteProject` en la base de datos y deja un registro en `activities` de que el vendedor movió manualmente la etapa.

### B. Modificación de Endpoints Existentes (Automatización)
Se deben inyectar actualizaciones automáticas de `salesStage` en los siguientes lugares:
1. `POST /api/quotes/send-email`: Setear a `"Cotización Enviada"`.
2. `POST /api/minutas`: Setear a `"Negociación"`.
3. `POST /api/purchase-orders`: Setear a `"Cierre"`.

---

## 6. Orden de Construcción (Build Order)

Un agente desarrollador deberá seguir estrictamente estos pasos:

1. **Step 1: Esquema de Base de Datos.** Modificar `prisma/schema.prisma` agregando el campo `salesStage` a `QuoteProject`. Ejecutar `npx prisma generate` y `npx prisma db push` (o crear la migración si se está usando Prisma Migrate).
2. **Step 2: Endpoint de Modificación Manual.** Crear el archivo `src/app/api/quote-projects/[id]/stage/route.ts` para permitir el override del estado.
3. **Step 3: Componente Visual `SalesPath.tsx`.** Construir el componente usando SVGs o CSS clip-path para los chevrons, integrando la lógica para llamar al endpoint del Step 2 cuando se solicite cambio manual.
4. **Step 4: Integración en la Interfaz.** Modificar la vista principal de detalles del proyecto (donde se carga el `QuoteProject`) para renderizar el componente `SalesPath` justo debajo del Header principal y antes de las pestañas.
5. **Step 5: Automatización de Triggers.** Inyectar el cambio de estado en la base de datos dentro del código de envío de correos, creación de minutas y recepción de OCs.
