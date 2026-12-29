"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Botón "Instalar app": solo aparece cuando el navegador la ofrece (Chrome/Edge/Android) y aún no está instalada. En iPhone explica cómo. */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const instalada = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (instalada) return;
    setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    const alOfrecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const alInstalar = () => setEvento(null);
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (!evento && !ios) return null;

  async function instalar() {
    if (!evento) return toast.info("En Safari toca Compartir y luego «Agregar a pantalla de inicio»", { duration: 8000 });
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    if (outcome === "accepted") setEvento(null);
  }

  return (
    <Button variant="outline" size="sm" onClick={instalar} className="hidden sm:inline-flex">
      <Download /> Instalar app
    </Button>
  );
}
