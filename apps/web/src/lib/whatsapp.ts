export function normalizePanamaPhone(phone: string): string {
  const digits = phone.replace(/\D+/g, '');
  if (digits.startsWith('507')) return digits;
  return `507${digits.replace(/^0+/, '')}`;
}

export function whatsAppLinks(phone: string, text: string): { web: string; app: string } {
  const digits = normalizePanamaPhone(phone);
  return {
    web: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
    app: `whatsapp://send?phone=${digits}&text=${encodeURIComponent(text)}`,
  };
}