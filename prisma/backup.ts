import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { crearRespaldo } from "../src/lib/respaldo";

// Uso: npm run db:backup   -> crea backups/super-mu-AAAA-MM-DD.db (una por día, conserva 14)
const db = new PrismaClient();

crearRespaldo(db, { carpeta: join(process.cwd(), "backups") })
  .then((r) => {
    console.log(r.creado ? `Respaldo creado: ${r.archivo}` : `Ya existe el respaldo de hoy: ${r.archivo}`);
    if (r.borrados.length) console.log(`Respaldos antiguos eliminados: ${r.borrados.join(", ")}`);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
