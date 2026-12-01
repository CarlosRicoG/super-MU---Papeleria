import { afterEach, describe, expect, it, vi } from "vitest";
import { datosNegocio, fichaLocal } from "@/lib/negocio";

afterEach(() => vi.unstubAllEnvs());

describe("datos del negocio para SEO local", () => {
  it("sin configurar no inventa dirección ni coordenadas", () => {
    for (const k of ["NEGOCIO_DIRECCION", "NEGOCIO_CIUDAD", "NEGOCIO_LAT", "NEGOCIO_LON", "NEGOCIO_TELEFONO", "SITE_URL"]) vi.stubEnv(k, "");
    const f = fichaLocal() as Record<string, unknown>;
    expect(f.name).toBe("Super MU");
    expect(f.address).toBeUndefined();
    expect(f.geo).toBeUndefined();
    expect(f.url).toBeUndefined();
  });

  it("con datos arma dirección, coordenadas y URL", () => {
    vi.stubEnv("SITE_URL", "https://supermu.example/");
    vi.stubEnv("NEGOCIO_CIUDAD", "Medellín");
    vi.stubEnv("NEGOCIO_DIRECCION", "Calle 10 # 20-30");
    vi.stubEnv("NEGOCIO_LAT", "6.2442");
    vi.stubEnv("NEGOCIO_LON", "-75.5812");
    const f = fichaLocal() as { url: string; address: { addressLocality: string; addressCountry: string }; geo: { latitude: number; longitude: number } };
    expect(f.url).toBe("https://supermu.example");
    expect(f.address).toMatchObject({ addressLocality: "Medellín", addressCountry: "CO" });
    expect(f.geo).toEqual({ "@type": "GeoCoordinates", latitude: 6.2442, longitude: -75.5812 });
  });

  it("ignora coordenadas inválidas o a medias", () => {
    vi.stubEnv("NEGOCIO_LAT", "999");
    vi.stubEnv("NEGOCIO_LON", "-75");
    expect(datosNegocio().coordenadas).toBeUndefined();
    vi.stubEnv("NEGOCIO_LAT", "6");
    vi.stubEnv("NEGOCIO_LON", "");
    expect(datosNegocio().coordenadas).toBeUndefined();
  });
});
