export function formatRut(value: string): string {
  const cleaned = value.replace(/[^0-9kK]/g, "").toUpperCase();
  if (!cleaned) return "";
  const dv = cleaned.slice(-1);
  const body = cleaned.slice(0, -1);
  if (!body) return dv;
  const parts: string[] = [];
  let rem = body;
  while (rem.length > 3) {
    parts.unshift(rem.slice(-3));
    rem = rem.slice(0, -3);
  }
  parts.unshift(rem);
  return parts.join(".") + "-" + dv;
}

export function validateRut(rut: string): boolean {
  const cleaned = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase().trim();
  if (cleaned.length < 2) return false;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  if (!/^\d+$/.test(body)) return false;
  if (!/^[\dK]$/.test(dv)) return false;
  let sum = 0;
  let mult = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const mod = 11 - (sum % 11);
  const expected = mod === 11 ? "0" : mod === 10 ? "K" : mod.toString();
  return dv === expected;
}
