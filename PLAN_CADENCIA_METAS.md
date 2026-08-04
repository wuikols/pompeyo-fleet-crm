# Plan de Implementación: Reestructuración CRM Pompeyo Fleet (Vías Relacional y Transaccional)

Este documento detalla el plan de acción para implementar el motor de cadencias de Leads, el módulo de Metas Mensuales, y el rediseño del Dashboard. Sirve como hoja de ruta técnica y de negocio para retomar el desarrollo en cualquier momento.

---

## 1. Visión Ejecutiva del Proyecto
Se dividirá la operación en dos vías medidas de forma independiente para evitar que la urgencia de los leads opaque el trabajo de prospección:
*   **Relacional:** Ciclo largo, construcción de cartera (requiere visitas y reuniones).
*   **Transaccional:** Ciclo rápido (Leads de marketing) que requiere respuesta inmediata mediante una cadencia estricta.

---

## 2. Ajustes Estratégicos Acordados

1.  **Motor de Cadencia por "Relevos":** En lugar de que el sistema programe las 12 fechas hacia el futuro desde el día 1, el sistema sólo creará el "Próximo Toque". Al completar ese toque, el sistema calcula la fecha y genera el siguiente. Esto hace que "pausar" a un cliente sea fácil y no rompa el calendario.
2.  **Manejo de Leads Pre-Cotización:** Se deberá definir una regla de cadencia inicial para los leads recién ingresados que no logran ser contactados en el primer intento, evitando que queden fuera del embudo al no tener cotización.
3.  **Hardcode en Fase 1:** Para el canal LEADS, se programará de forma estricta la regla de 12 toques directamente en código. Se pospondrá la construcción de la interfaz administrativa dinámica (plantillas) para la Fase 2, tras validar el uso por parte del equipo.
4.  **Métricas Rápidas:** Se inyectarán variables en la Base de Datos (ej. `firstTouchUnder24h`, fechas de cambio de etapa) para que el Panel de Control se cargue rápidamente sin tener que calcular el historial completo cada vez.

---

## 3. Cambios Técnicos en Prisma (Base de Datos)

Se incorporarán las siguientes modificaciones al esquema `prisma/schema.prisma` al iniciar el desarrollo:

```prisma
// 1. Nuevos campos para optimizar las consultas de embudo (Funnel)
model QuoteProject {
  // ...
  stageCotizacionEnviadaAt DateTime?
  stageCompraRealAt        DateTime?
  stageFracasadaAt         DateTime?
}

// 2. Modificación de Actividades (Visitas en Terreno)
model Activity {
  // ...
  contactPerson   String?   // Obligatorio para visitas en terreno
  meetingTopics   String?   // Reemplaza al checkbox simple
}

// 3. Nuevo Modelo: Metas Mensuales (Inmutables)
model Goal {
  id           String   @id @default(uuid())
  month        Int
  year         Int
  userId       String?  // Nulo si es meta global del departamento
  metric       String   // "visitas_terreno", "cumplimiento_cadencia", etc.
  targetValue  Float
  actualValue  Float    @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

// 4. Nuevo Modelo: Instancia de Cadencia por Cliente
model ClientCadence {
  id                 String   @id @default(uuid())
  clientId           String
  ownerId            String
  status             String   @default("active") // active, paused, completed, stopped
  currentTouchNumber Int      @default(1)
  firstTouchUnder24h Boolean? 
  pausedUntil        DateTime?
  pauseReason        String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  touches            CadenceTouch[]
}

// 5. Nuevo Modelo: Tareas/Toques de Cadencia
model CadenceTouch {
  id               String   @id @default(uuid())
  cadenceId        String
  touchNumber      Int
  scheduledDate    DateTime // Día hábil calculado
  completedAt      DateTime?
  result           String?  // "Contactado", "Llamé, no contestó", etc.
  isLate           Boolean  @default(false)
}
```

---

## 4. Estructura del Panel de Control (Dashboard)

El Dashboard actual se reorganizará en tres alturas:

*   **Altura 1 (Metas):** Dos tarjetas del mismo peso visual (Relacional y Transaccional). Comparación directa del progreso vs. las metas del mes cargadas en la tabla `Goal`.
*   **Altura 2 (Urgencias / Tareas de Hoy):** Franja de alertas mostrando toques de cadencia atrasados, negocios estancados > 30 días, clientes sin contacto > 90 días, y cotizaciones por vencer.
*   **Altura 3 (Detalle Histórico):** Gráficos de evolución del pipeline y listados de cotizaciones actuales (el dashboard existente, desplazado hacia abajo).

---

## 5. Próximos Pasos para el Desarrollo

1.  **Ejecutar los cambios en Prisma:** Agregar los modelos al esquema y correr `npx prisma db push`.
2.  **Crear el motor de relevos (CRON o API):** Programar la lógica que asigna los toques diarios/semanales basados en el contador de `currentTouchNumber`.
3.  **Actualizar UI de Actividades:** Modificar el formulario de nueva actividad para exigir los datos de la Visita en Terreno.
4.  **Desarrollar Alturas 1 y 2 del Dashboard:** Consumir los datos de las nuevas tablas para pintar los medidores de metas y las alertas diarias.

*Nota:* El bug 403 reportado en `/api/opportunities` ya figura corregido en el código (ya utiliza el permiso `"negocios"`). Su fallo se debe a la falta de correr el `seed` de la base de datos local/producción, lo cual deberá hacerse como parte del despliegue.
