import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { controlDeVentas } from "@/modules/seguridad/control-ventas";
import { crearUsuario, resetDb } from "./helpers";

describe("control de ventas", () => {
  beforeEach(resetDb);
  it("agrupa por persona, cuenta anulaciones y devoluciones y marca los descuentos altos", async () => {
    const ana = await crearUsuario("ADMIN", "ana@test.com");
    const venta = (nro: number, subtotal: number, descuento: number, estado = "COMPLETADA") =>
      db.sale.create({ data: { nro, userId: ana.id, subtotal, descuento, total: subtotal - descuento, ganancia: 0, estado } });
    await venta(1, 10_000, 0);
    const grande = await venta(2, 10_000, 3_000); // 30 %
    await venta(3, 10_000, 500, "ANULADA");
    await db.auditLog.create({ data: { userId: ana.id, accion: "VENTA_ANULADA", entidad: "Sale", entidadId: 3, detalle: JSON.stringify({ total: 9500 }) } });
    await db.auditLog.create({ data: { userId: ana.id, accion: "DEVOLUCION_REGISTRADA", entidad: "Sale", entidadId: 1, detalle: JSON.stringify({ reembolso: 2000 }) } });
    const r = await controlDeVentas();
    expect(r.usuarios).toHaveLength(1);
    expect(r.usuarios[0]).toMatchObject({ ventas: 2, vendido: 17_000, descuento: 3_000, anuladas: 1, valorAnulado: 9_500, devoluciones: 1, reembolsado: 2_000 });
    expect(r.usuarios[0].pctDescuento).toBe(15);
    expect(r.sospechosas.map((s) => s.id)).toEqual([grande.id]);
    expect(r.sospechosas[0].pct).toBe(30);
  });
});
