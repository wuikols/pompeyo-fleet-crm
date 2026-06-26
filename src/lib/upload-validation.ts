/**
 * Validación de archivos subidos al servidor.
 * Centraliza whitelist de MIME types, límites de tamaño y sanitización de nombres.
 */

// ── Whitelists por categoría ──────────────────────────────────────────────────

export const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",                                                    // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.ms-excel",                                              // .xls
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",    // .xlsx
  "text/plain",
  "text/csv",
]);

export const SPREADSHEET_MIME_TYPES = new Set([
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain", // algunos sistemas envían CSV como text/plain
  "application/octet-stream", // fallback genérico que algunos navegadores usan para .xlsx
]);

export const PURCHASE_ORDER_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

// Extensiones permitidas como segunda línea de defensa (nombre del archivo)
const DOCUMENT_EXTENSIONS = new Set([
  "pdf", "jpg", "jpeg", "png", "webp", "gif",
  "doc", "docx", "xls", "xlsx", "csv", "txt",
]);

const SPREADSHEET_EXTENSIONS = new Set(["xls", "xlsx", "csv", "txt"]);

const PURCHASE_ORDER_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "webp"]);

// ── Límites de tamaño ─────────────────────────────────────────────────────────

export const SIZE_LIMITS = {
  clientFile: 10 * 1024 * 1024,     // 10 MB
  purchaseOrder: 20 * 1024 * 1024,  // 20 MB
  spreadsheet: 50 * 1024 * 1024,    // 50 MB (listas de precios pueden ser grandes)
} as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Extrae la extensión en minúsculas de un nombre de archivo. */
export function getExtension(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

/**
 * Sanitiza el nombre del archivo:
 * - Elimina path traversal (../, /)
 * - Elimina caracteres peligrosos
 * - Trunca a 200 caracteres
 */
export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[/\\]/g, "") // path traversal
    .replace(/\.\./g, "")  // dot-dot
    .replace(/[<>:"|?*\x00-\x1f]/g, "") // caracteres no permitidos en nombres de archivo
    .trim()
    .slice(0, 200) || "archivo";
}

// ── Validadores ───────────────────────────────────────────────────────────────

export interface FileValidationError {
  error: string;
  status: number;
}

/**
 * Valida un archivo recibido como base64 (endpoint de archivos de cliente).
 */
export function validateBase64File(params: {
  fileData: string;
  mimeType: string | undefined;
  sizeBytes: number | undefined;
  originalName: string | undefined;
}): FileValidationError | null {
  const { fileData, mimeType, sizeBytes, originalName } = params;

  // Tamaño: verificar desde sizeBytes y también desde el propio base64
  const maxSize = SIZE_LIMITS.clientFile;
  if (sizeBytes && sizeBytes > maxSize) {
    return { error: "El archivo supera el límite de 10 MB.", status: 400 };
  }

  // Verificación adicional: el string base64 ocupa ~4/3 del tamaño real
  const estimatedSize = Math.ceil((fileData.length * 3) / 4);
  if (estimatedSize > maxSize) {
    return { error: "El archivo supera el límite de 10 MB.", status: 400 };
  }

  // Validar MIME type
  if (mimeType && !DOCUMENT_MIME_TYPES.has(mimeType)) {
    return {
      error: `Tipo de archivo no permitido: ${mimeType}. Formatos aceptados: PDF, imágenes (JPG, PNG, WEBP), Word, Excel, CSV.`,
      status: 415,
    };
  }

  // Validar extensión como respaldo
  if (originalName) {
    const ext = getExtension(originalName);
    if (ext && !DOCUMENT_EXTENSIONS.has(ext)) {
      return {
        error: `Extensión de archivo no permitida (.${ext}). Formatos aceptados: pdf, jpg, png, webp, doc, docx, xls, xlsx, csv.`,
        status: 415,
      };
    }
  }

  return null;
}

/**
 * Valida un archivo recibido como File (FormData) para órdenes de compra.
 */
export function validatePurchaseOrderFile(file: File): FileValidationError | null {
  if (file.size > SIZE_LIMITS.purchaseOrder) {
    return { error: "El archivo supera el límite de 20 MB.", status: 400 };
  }

  if (file.size === 0) {
    return { error: "El archivo está vacío.", status: 400 };
  }

  if (!PURCHASE_ORDER_MIME_TYPES.has(file.type)) {
    return {
      error: `Tipo de archivo no permitido: ${file.type || "(desconocido)"}. Solo se aceptan PDF e imágenes (JPG, PNG, WEBP).`,
      status: 415,
    };
  }

  const ext = getExtension(file.name);
  if (ext && !PURCHASE_ORDER_EXTENSIONS.has(ext)) {
    return {
      error: `Extensión no permitida (.${ext}). Solo se aceptan: pdf, jpg, png, webp.`,
      status: 415,
    };
  }

  return null;
}

/**
 * Valida un archivo Excel/CSV para listas de precios o homologación.
 */
export function validateSpreadsheetFile(file: File): FileValidationError | null {
  if (file.size > SIZE_LIMITS.spreadsheet) {
    return { error: "El archivo supera el límite de 50 MB.", status: 400 };
  }

  if (file.size === 0) {
    return { error: "El archivo está vacío.", status: 400 };
  }

  const ext = getExtension(file.name);
  if (!SPREADSHEET_EXTENSIONS.has(ext)) {
    return {
      error: `Extensión no permitida (.${ext || "desconocida"}). Solo se aceptan: xlsx, xls, csv.`,
      status: 415,
    };
  }

  // Verificar MIME type solo cuando el navegador lo informa correctamente
  // (algunos navegadores envían application/octet-stream para archivos Excel)
  if (file.type && file.type !== "application/octet-stream" && !SPREADSHEET_MIME_TYPES.has(file.type)) {
    return {
      error: `Tipo de archivo no permitido: ${file.type}. Solo se aceptan Excel (xlsx, xls) o CSV.`,
      status: 415,
    };
  }

  return null;
}
