/**
 * Formateadores y Validadores de datos para Chile (RUT y Teléfono Celular)
 */

/**
 * Limpia el RUT de puntos y guion, dejando solo dígitos y la letra K.
 */
export function cleanRUT(rut: string): string {
  if (!rut) return "";
  return rut.replace(/[^0-9kK]/g, "");
}

/**
 * Formatea un RUT a su formato estándar: xx.xxx.xxx-x
 */
export function formatRUT(rut: string): string {
  const cleaned = cleanRUT(rut);
  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned;

  const dv = cleaned.slice(-1).toUpperCase();
  const body = cleaned.slice(0, -1);

  // Formatear el cuerpo con puntos miles
  let formattedBody = "";
  let count = 0;
  for (let i = body.length - 1; i >= 0; i--) {
    formattedBody = body[i] + formattedBody;
    count++;
    if (count === 3 && i > 0) {
      formattedBody = "." + formattedBody;
      count = 0;
    }
  }

  return `${formattedBody}-${dv}`;
}

/**
 * Valida un RUT chileno usando el algoritmo de Módulo 11.
 */
export function validateRUT(rut: string): boolean {
  const cleaned = cleanRUT(rut);
  if (cleaned.length < 2) return false;

  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1).toUpperCase();

  // Validar que el cuerpo sea solo números
  if (!/^\d+$/.test(body)) return false;

  let sum = 0;
  let multiplier = 2;

  // Calcular suma ponderada
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i], 10) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const expectedDvNum = 11 - (sum % 11);
  let expectedDv = "";
  
  if (expectedDvNum === 11) {
    expectedDv = "0";
  } else if (expectedDvNum === 10) {
    expectedDv = "K";
  } else {
    expectedDv = expectedDvNum.toString();
  }

  return dv === expectedDv;
}

/**
 * Formatea un número de celular chileno al formato premium: +56 9 xxxx xxxx
 */
export function formatPhone(phone: string): string {
  if (!phone) return "";

  // Remover todo lo que no sea dígito
  let digits = phone.replace(/\D/g, "");

  // Si comienza con 56, removerlo para trabajar con el número base
  if (digits.startsWith("56")) {
    digits = digits.slice(2);
  }

  // Si comienza con 9, el número restante es de 8 dígitos.
  // Si no comienza con 9, asumimos que nos pasaron los 8 dígitos finales.
  let rest = digits;
  if (digits.startsWith("9")) {
    rest = digits.slice(1);
  }

  // Limitar los dígitos restantes a 8 (para formar los 9 dígitos móviles chilenos en total)
  rest = rest.slice(0, 8);

  if (rest.length === 0 && !digits.startsWith("9")) {
    return "";
  }

  let formatted = "+56 9";

  if (rest.length > 0) {
    formatted += " " + rest.slice(0, 4);
  }
  if (rest.length > 4) {
    formatted += " " + rest.slice(4, 8);
  }

  return formatted;
}
