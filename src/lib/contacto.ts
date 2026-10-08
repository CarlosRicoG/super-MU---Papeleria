/** Enlace `wa.me` para celulares colombianos. Devuelve null si el número no sirve para WhatsApp. */
export function enlaceWhatsApp(numero: string | null | undefined, texto?: string): string | null {
  const digitos = (numero ?? "").replace(/\D/g, "");
  let completo: string | null = null;
  if (digitos.length === 10 && digitos.startsWith("3")) completo = `57${digitos}`;
  else if (digitos.length === 12 && digitos.startsWith("573")) completo = digitos;
  if (!completo) return null;
  return `https://wa.me/${completo}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
