/** Datos públicos del negocio para posicionamiento (SEO local / geo). Todo sale del entorno y es opcional: sin datos no se publica nada inventado. */
const limpio = (v: string | undefined) => v?.trim() || undefined;
const numero = (v: string | undefined) => {
  const n = Number(limpio(v));
  return limpio(v) !== undefined && Number.isFinite(n) ? n : undefined;
};

export function datosNegocio() {
  const lat = numero(process.env.NEGOCIO_LAT);
  const lon = numero(process.env.NEGOCIO_LON);
  return {
    nombre: limpio(process.env.NEGOCIO_NOMBRE) ?? "Super MU",
    url: limpio(process.env.SITE_URL)?.replace(/\/+$/, ""),
    direccion: limpio(process.env.NEGOCIO_DIRECCION),
    telefono: limpio(process.env.NEGOCIO_TELEFONO),
    ciudad: limpio(process.env.NEGOCIO_CIUDAD),
    departamento: limpio(process.env.NEGOCIO_DEPARTAMENTO),
    pais: limpio(process.env.NEGOCIO_PAIS) ?? "CO",
    coordenadas: lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : undefined,
  };
}

/** Ficha schema.org del negocio (JSON-LD). Los buscadores y asistentes de IA la usan para ubicarlo. */
export function fichaLocal() {
  const n = datosNegocio();
  return {
    "@context": "https://schema.org",
    "@type": "OfficeEquipmentStore",
    name: n.nombre,
    description: `${n.nombre}: papelería${n.ciudad ? ` en ${n.ciudad}` : ""}. Útiles escolares, de oficina y arte.`,
    ...(n.url && { url: n.url, image: `${n.url}/brand/logo.svg` }),
    ...(n.telefono && { telephone: n.telefono }),
    ...((n.direccion || n.ciudad) && {
      address: {
        "@type": "PostalAddress",
        ...(n.direccion && { streetAddress: n.direccion }),
        ...(n.ciudad && { addressLocality: n.ciudad }),
        ...(n.departamento && { addressRegion: n.departamento }),
        addressCountry: n.pais,
      },
    }),
    ...(n.coordenadas && { geo: { "@type": "GeoCoordinates", latitude: n.coordenadas.lat, longitude: n.coordenadas.lon } }),
  };
}
