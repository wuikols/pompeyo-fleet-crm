export const formatRut = (rut: string): string => {
  const clean = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (!clean) return '';
  if (clean.length <= 1) return clean;
  
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  
  return `${formattedBody}-${dv}`;
};

export const validateRut = (rut: string): boolean => {
  if (!/^[0-9]{1,2}\.[0-9]{3}\.[0-9]{3}-[0-9K]$/i.test(rut)) return false;
  
  const clean = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  let t = parseInt(clean.slice(0, -1), 10);
  let m = 0, s = 1;
  
  while (t > 0) {
    s = (s + t % 10 * (9 - m++ % 6)) % 11;
    t = Math.floor(t / 10);
  }
  
  const v = (s > 0) ? (s - 1) + '' : 'K';
  return v === clean.slice(-1);
};

export const formatPhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  
  let normalized = digits;
  if (normalized.startsWith('569')) {
    normalized = normalized.slice(3);
  } else if (normalized.startsWith('56')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('9')) {
    normalized = normalized.slice(1);
  }

  if (normalized.length === 0 && phone.length > 0 && !phone.includes('9')) {
     return phone; // Allow typing before reaching 9
  }
  
  let result = '+56 9';
  if (normalized.length > 0) {
    result += ' ' + normalized.slice(0, 4);
  }
  if (normalized.length > 4) {
    result += ' ' + normalized.slice(4, 8);
  }
  
  return result;
};

export const validatePhone = (phone: string): boolean => {
  // Should match +56 9 XXXX XXXX completely
  return /^\+56 9 \d{4} \d{4}$/.test(phone);
};

export const validateEmail = (email: string): boolean => {
  // Formato: usuario@dominio.tld — TLD mínimo 2 letras (cl, com, net, etc.)
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim());
};
