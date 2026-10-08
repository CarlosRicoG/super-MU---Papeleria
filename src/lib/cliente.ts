/**
 * `fetch` para las pantallas: si la sesión venció (401) manda al login en vez de mostrar un error confuso.
 * Solo para usar en el navegador.
 */
export async function llamarApi(entrada: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(entrada, init);
  if (res.status === 401) {
    window.location.assign("/login");
    return new Promise<Response>(() => {}); // la página se recarga; no seguir con el flujo actual
  }
  return res;
}
