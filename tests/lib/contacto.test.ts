import { describe, expect, it } from "vitest";
import { enlaceWhatsApp } from "@/lib/contacto";
import { textoPedido } from "@/lib/pedido";

describe("enlace de WhatsApp", () => {
  it("agrega el indicativo de Colombia a celulares de 10 dígitos", () => {
    expect(enlaceWhatsApp("300 123 4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsApp("(310) 999-8877")).toBe("https://wa.me/573109998877");
  });
  it("respeta números que ya traen el indicativo", () => {
    expect(enlaceWhatsApp("+57 300 123 4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsApp("573001234567")).toBe("https://wa.me/573001234567");
  });
  it("incluye el mensaje codificado", () => {
    expect(enlaceWhatsApp("3001234567", "Hola, pedido #1")).toBe("https://wa.me/573001234567?text=Hola%2C%20pedido%20%231");
  });
  it("devuelve null si no hay un número usable", () => {
    expect(enlaceWhatsApp(null)).toBeNull();
    expect(enlaceWhatsApp("")).toBeNull();
    expect(enlaceWhatsApp("123")).toBeNull();
    expect(enlaceWhatsApp("sin teléfono")).toBeNull();
  });
});

describe("texto del pedido a proveedor", () => {
  const grupo = {
    proveedor: { nombre: "Papelera Central", contacto: "Marta" },
    productos: [
      { nombre: "Cuaderno cosido 100 hojas", sugerido: 24, unidad: "und", stockActual: 0 },
      { nombre: "Resma carta", sugerido: 5, unidad: "resma", stockActual: 2 },
    ],
  };

  it("arma una lista legible con cantidades y unidades", () => {
    const t = textoPedido(grupo);
    expect(t).toContain("Hola Marta");
    expect(t).toContain("Papelera Central");
    expect(t).toContain("• 24 und — Cuaderno cosido 100 hojas");
    expect(t).toContain("• 5 resma — Resma carta");
    expect(t.trim().endsWith("¡Gracias!")).toBe(true);
  });
  it("sin contacto saluda al proveedor por nombre", () => {
    expect(textoPedido({ ...grupo, proveedor: { nombre: "Papelera Central", contacto: null } })).toContain("Hola Papelera Central");
  });
  it("sin proveedor arma una lista de compras genérica", () => {
    const t = textoPedido({ ...grupo, proveedor: null });
    expect(t).toContain("Lista de compras");
    expect(t).toContain("• 24 und — Cuaderno cosido 100 hojas");
  });
});
