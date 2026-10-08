"use client";

import { useEffect, useState } from "react";
import type { SeccionMenu } from "@/lib/menu";
import { cn } from "@/lib/utils";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const CLAVE = "mu_sidebar_compacto";

export function AppShell({
  nombre, rol, secciones, children,
}: {
  nombre: string;
  rol: string;
  secciones: SeccionMenu[];
  children: React.ReactNode;
}) {
  const [compacto, setCompacto] = useState(false);

  useEffect(() => {
    try {
      setCompacto(localStorage.getItem(CLAVE) === "1");
    } catch {}
  }, []);

  function alternar() {
    setCompacto((c) => {
      try {
        localStorage.setItem(CLAVE, c ? "0" : "1");
      } catch {}
      return !c;
    });
  }

  return (
    <div className="min-h-screen">
      <Sidebar secciones={secciones} compacto={compacto} onAlternar={alternar} />
      <div className={cn("transition-[padding] duration-200", compacto ? "lg:pl-[4.75rem]" : "lg:pl-64")}>
        <Topbar nombre={nombre} rol={rol} secciones={secciones} />
        <main className="mx-auto max-w-[96rem] p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
