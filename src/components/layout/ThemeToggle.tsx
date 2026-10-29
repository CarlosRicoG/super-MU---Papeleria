"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CLAVE = "mu_tema";

export function ThemeToggle() {
  const [oscuro, setOscuro] = useState(false);

  useEffect(() => {
    setOscuro(document.documentElement.classList.contains("dark"));
  }, []);

  function alternar() {
    const nuevo = !oscuro;
    document.documentElement.classList.toggle("dark", nuevo);
    setOscuro(nuevo);
    try {
      localStorage.setItem(CLAVE, nuevo ? "oscuro" : "claro");
    } catch {}
  }

  return (
    <Button variant="ghost" size="icon" onClick={alternar} aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"} title={oscuro ? "Modo claro" : "Modo oscuro"}>
      <span className="relative grid size-5 place-items-center">
        <Sun className={cn("absolute transition-all duration-500", oscuro ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0")} />
        <Moon className={cn("absolute transition-all duration-500", oscuro ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100")} />
      </span>
    </Button>
  );
}
