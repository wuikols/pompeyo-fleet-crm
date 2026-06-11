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
  let rest = digits;
  if (rest.startsWith('56')) {
    rest = rest.slice(2);
  }
  
  if (rest.length === 0) {
    return phone.startsWith('+') ? '+' : '';
  }
  
  if (rest.startsWith('9')) {
    let result = '+56 9';
    if (rest.length > 1) {
      result += ' ' + rest.slice(1, 5);
    }
    if (rest.length > 5) {
      result += ' ' + rest.slice(5, 9);
    }
    return result;
  } else if (rest.startsWith('2')) {
    let result = '+56 2';
    if (rest.length > 1) {
      result += ' ' + rest.slice(1, 5);
    }
    if (rest.length > 5) {
      result += ' ' + rest.slice(5, 9);
    }
    return result;
  } else {
    const area = rest.slice(0, 2);
    const num = rest.slice(2);
    let result = `+56 ${area}`;
    if (num.length > 0) {
      result += ' ' + num.slice(0, 3);
    }
    if (num.length > 3) {
      result += ' ' + num.slice(3, 7);
    }
    if (num.length > 7) {
      result += num.slice(7);
    }
    return result;
  }
};

export const validatePhone = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 12 && digits.startsWith('56');
};

export const validateEmail = (email: string): boolean => {
  // Formato: usuario@dominio.tld — TLD mínimo 2 letras (cl, com, net, etc.)
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim());
};
