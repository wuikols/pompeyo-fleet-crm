export function formatChileanPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  let local = digits.startsWith("56") ? digits.slice(2) : digits;
  local = local.slice(0, 9);
  if (!local) return "";
  let result = "+56";
  if (local.length >= 1) result += " " + local[0];
  if (local.length >= 2) result += " " + local.slice(1, Math.min(5, local.length));
  if (local.length >= 6) result += " " + local.slice(5, 9);
  return result;
}
