/** Guías públicas sobre papelería: contenido para que la gente (y los buscadores) encuentren el negocio al buscar estos temas. */
export type Guia = {
  slug: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  /** AAAA-MM-DD */
  fecha: string;
  minutos: number;
  secciones: { titulo: string; parrafos: string[]; lista?: string[] }[];
  preguntas: { pregunta: string; respuesta: string }[];
};

export const GUIAS: Guia[] = [
  {
    slug: "lista-de-utiles-escolares",
    titulo: "Lista de útiles escolares: qué comprar para el regreso a clases",
    descripcion: "Una lista práctica de útiles escolares por categoría, con consejos para comprar lo justo y no olvidar nada antes de empezar el año.",
    categoria: "Útiles escolares",
    fecha: "2026-12-01",
    minutos: 4,
    secciones: [
      {
        titulo: "Empieza por la lista del colegio",
        parrafos: [
          "Antes de salir a comprar, revisa la lista oficial de la institución: cada colegio pide cantidades y referencias distintas, y comprar de más es la forma más común de gastar sin necesidad.",
          "Separa lo que ya tienes del año anterior. Muchos cuadernos con hojas libres, colores y reglas se pueden reutilizar sin problema.",
        ],
      },
      {
        titulo: "Lo básico que casi nunca falta",
        parrafos: ["Estos artículos aparecen en casi cualquier lista, sin importar el grado:"],
        lista: [
          "Cuadernos (rayados, cuadriculados o de dibujo según la materia) y carpetas.",
          "Lápices de grafito, borrador y sacapuntas.",
          "Esferos de tinta azul y negra, y resaltadores.",
          "Regla, escuadras y transportador desde primaria alta.",
          "Colores, marcadores y plastilina para los más pequeños.",
          "Pegante en barra, tijeras de punta redonda y cinta.",
          "Block de hojas, cartulina y papel iris para trabajos.",
        ],
      },
      {
        titulo: "Cómo ahorrar sin perder calidad",
        parrafos: [
          "Compra primero lo que se gasta rápido y de buena calidad: esferos, lápices y cuadernos cosidos. Los colores y las tijeras sí conviene que sean resistentes porque duran todo el año.",
          "Etiqueta cada útil con el nombre del niño; así se pierden menos y se devuelven más. Y si puedes, compra todo en un solo lugar para pedir cambios y revisar la lista completa de una vez.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Cuándo conviene comprar los útiles escolares?", respuesta: "Con algunas semanas de anticipación. Al comprar con calma puedes comparar referencias, completar la lista sin afán y evitar la prisa de los últimos días antes de clases." },
      { pregunta: "¿Qué cuadernos necesita un niño de primaria?", respuesta: "Depende del colegio, pero lo habitual es uno rayado por materia de lenguaje, uno cuadriculado para matemáticas y uno de dibujo. Siempre confirma con la lista oficial." },
      { pregunta: "¿Se pueden reutilizar los útiles del año pasado?", respuesta: "Sí. Los cuadernos con hojas libres, las reglas, los colores y las tijeras en buen estado se pueden reutilizar y así reduces el gasto." },
    ],
  },
  {
    slug: "como-elegir-un-cuaderno",
    titulo: "Cómo elegir un cuaderno: tipos, rayado y encuadernación",
    descripcion: "Diferencias entre cuaderno rayado, cuadriculado, argollado y cosido, y cómo elegir el adecuado según el uso: estudio, trabajo o dibujo.",
    categoria: "Cuadernos y papel",
    fecha: "2026-12-01",
    minutos: 4,
    secciones: [
      {
        titulo: "El tipo de hoja importa",
        parrafos: ["Elegir bien el rayado hace que escribir y estudiar sea más cómodo:"],
        lista: [
          "Rayado: el más común para escribir texto, ideal para lenguaje, sociales y apuntes generales.",
          "Cuadriculado: facilita alinear números y trazar gráficas, por eso es el preferido en matemáticas y ciencias.",
          "Blanco o de dibujo: para dibujar, esquemas y mapas mentales sin líneas que estorben.",
          "Puntos: un punto medio entre blanco y cuadriculado, popular para organizar notas y planeadores.",
        ],
      },
      {
        titulo: "Encuadernación: cosido, argollado o grapado",
        parrafos: [
          "El cuaderno cosido es el más duradero y es una buena opción para uso diario durante todo el año. El argollado permite arrancar y reordenar hojas, y se abre completamente plano, lo que ayuda a escribir cómodo.",
          "El grapado es económico y suficiente para cuadernos de poco uso, como borradores o tareas cortas.",
        ],
      },
      {
        titulo: "Tamaño, hojas y calidad del papel",
        parrafos: [
          "El tamaño grande ofrece más espacio por página; el pequeño es más fácil de cargar. Piensa en el uso: uno de escritorio puede ser grande, y uno para la mochila, compacto.",
          "Si usas esfero con tinta que traspasa, busca un papel de mayor gramaje. Un papel más grueso evita que la tinta se vea por detrás y mejora la escritura con marcadores suaves.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Qué cuaderno es mejor para matemáticas?", respuesta: "El cuadriculado, porque las líneas ayudan a mantener alineados los números y a dibujar gráficas y figuras con más precisión." },
      { pregunta: "¿Es mejor un cuaderno cosido o argollado?", respuesta: "El cosido dura más y es ideal para todo el año. El argollado es práctico cuando quieres reorganizar o arrancar hojas y necesitas que se abra plano." },
      { pregunta: "¿Cómo evito que la tinta traspase la hoja?", respuesta: "Elige cuadernos con papel de mayor gramaje o usa esferos de tinta más seca. Si usas marcadores, prueba primero en una hoja del final." },
    ],
  },
  {
    slug: "tipos-de-papel-y-gramaje",
    titulo: "Tipos de papel y gramaje: bond, opalina, cartulina y kraft",
    descripcion: "Guía para entender los tipos de papel, el gramaje y los tamaños carta, oficio y A4 para elegir el papel correcto en cada trabajo.",
    categoria: "Cuadernos y papel",
    fecha: "2026-12-01",
    minutos: 5,
    secciones: [
      {
        titulo: "Qué significa el gramaje",
        parrafos: [
          "El gramaje indica cuánto pesa una hoja por metro cuadrado, medido en gramos (g/m²). A mayor gramaje, el papel es más grueso y más rígido.",
          "Como referencia general, el papel de impresión de uso diario suele rondar los 75 g/m². Por encima de 120 g/m² ya se siente más firme, y la cartulina y el cartón son todavía más gruesos.",
        ],
      },
      {
        titulo: "Los papeles más usados",
        parrafos: ["Cada papel sirve para algo distinto:"],
        lista: [
          "Papel bond: el de siempre para impresión, fotocopias y tareas. Liso y económico.",
          "Opalina: más blanca y gruesa, con un acabado fino. Muy usada en invitaciones, portadas y trabajos que deben verse bien.",
          "Cartulina: gruesa y rígida, ideal para carteleras, tarjetas y manualidades.",
          "Papel kraft: de color café natural, popular para empaques, etiquetas y proyectos artesanales.",
          "Papel iris y de colores: perfecto para manualidades, recortes y trabajos escolares.",
        ],
      },
      {
        titulo: "Tamaños: carta, oficio y A4",
        parrafos: [
          "La hoja tamaño carta mide aproximadamente 21,6 × 27,9 cm y es la más común para documentos y tareas. El oficio es más largo, cerca de 21,6 × 33 cm, y se usa en algunos trámites. El A4 mide 21 × 29,7 cm y es el estándar internacional.",
          "Antes de imprimir, confirma qué tamaño te piden: una diferencia de pocos milímetros puede desacomodar un documento.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Qué papel uso para imprimir una tarea?", respuesta: "Papel bond tamaño carta es suficiente para tareas y documentos de uso diario. Para trabajos que quieres presentar mejor, prueba con papel de mayor gramaje." },
      { pregunta: "¿Cuál es la diferencia entre carta y A4?", respuesta: "El carta es un poco más ancho y corto (21,6 × 27,9 cm) que el A4 (21 × 29,7 cm). En la mayoría de impresoras sirven ambos, pero conviene configurar el tamaño correcto." },
      { pregunta: "¿Para qué sirve la cartulina?", respuesta: "Para trabajos que necesitan rigidez: carteleras, tarjetas, maquetas y manualidades. Es más gruesa que el papel bond y soporta mejor el pegante y los marcadores." },
    ],
  },
  {
    slug: "lapices-esferos-y-marcadores",
    titulo: "Lápices, esferos y marcadores: cuál usar en cada caso",
    descripcion: "Diferencias entre lápiz HB y 2B, esfero de tinta gel o seca, resaltadores y marcadores permanentes, para elegir bien según lo que escribes.",
    categoria: "Escritura",
    fecha: "2026-12-01",
    minutos: 4,
    secciones: [
      {
        titulo: "Lápices: HB, 2B y más",
        parrafos: [
          "La letra y el número del lápiz indican su dureza. El HB es el punto medio y el más usado para escribir. El 2B es más blando, deja un trazo más oscuro y suave, y es muy usado para dibujar y sombrear.",
          "Para exámenes de lectura óptica suele pedirse un lápiz de trazo oscuro; confirma siempre con la indicación del examen.",
        ],
      },
      {
        titulo: "Esferos y bolígrafos",
        parrafos: [
          "El esfero de tinta seca es el clásico: económico y de secado rápido. La tinta gel se desliza más suave y da un trazo más intenso, aunque tarda un poco más en secar y se corre con la humedad.",
          "Si escribes mucho, elige un cuerpo cómodo con agarre; con el tiempo evita fatiga en la mano.",
        ],
      },
      {
        titulo: "Resaltadores y marcadores",
        parrafos: ["No todos los marcadores sirven para lo mismo:"],
        lista: [
          "Resaltador: tinta transparente para subrayar sin tapar el texto. Mejor en tonos pastel para estudiar sin cansar la vista.",
          "Marcador permanente: se fija en casi cualquier superficie; ideal para rotular, pero puede traspasar el papel.",
          "Marcador para tablero: se borra fácilmente; úsalo solo en superficies lisas diseñadas para eso.",
          "Marcadores de colores: para esquemas, mapas mentales y dibujo escolar.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Qué lápiz es mejor para escribir, HB o 2B?", respuesta: "El HB es el estándar para escribir. El 2B es más blando y oscuro, mejor para dibujar o sombrear." },
      { pregunta: "¿Tinta gel o tinta seca?", respuesta: "La tinta seca es económica y de secado rápido. La tinta gel escribe más suave e intenso, pero conviene dejarla secar y evitar la humedad." },
      { pregunta: "¿Cómo elijo un resaltador?", respuesta: "Prefiere tinta transparente y colores pastel: se lee el texto debajo, no traspasa tanto y es más cómodo para estudiar durante mucho tiempo." },
    ],
  },
  {
    slug: "papeleria-para-oficina-en-casa",
    titulo: "Papelería para tu oficina en casa: lo esencial para trabajar ordenado",
    descripcion: "Los artículos de papelería que no deben faltar en una oficina en casa para organizar documentos, tomar notas y trabajar con comodidad.",
    categoria: "Oficina",
    fecha: "2026-12-01",
    minutos: 4,
    secciones: [
      {
        titulo: "Organiza tus documentos",
        parrafos: [
          "El orden empieza con un sistema simple: carpetas, separadores y archivadores. Rotula cada carpeta y guarda por tema o por fecha, nunca mezcles pendientes con documentos ya resueltos.",
          "Los ganchos, clips, el perforador y la grapadora son pequeños pero te ahorran tiempo todos los días.",
        ],
      },
      {
        titulo: "Para tomar notas y planear",
        parrafos: ["Un buen sistema de notas evita que se pierdan ideas y tareas:"],
        lista: [
          "Libreta o cuaderno de apuntes para reuniones y llamadas.",
          "Notas adhesivas para recordatorios visibles en el escritorio.",
          "Agenda o planeador semanal para organizar compromisos.",
          "Marcadores y resaltadores para destacar lo importante.",
        ],
      },
      {
        titulo: "Insumos de impresión y oficina",
        parrafos: [
          "Ten a la mano resmas de papel tamaño carta, sobres, cinta, pegante y tijeras. Si imprimes con frecuencia, calcula cuánto papel gastas al mes y compra por resma para ahorrar.",
          "Un escritorio despejado ayuda a concentrarse: guarda lo que no usas a diario y deja a la vista solo lo esencial.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Qué papelería necesito para una oficina en casa?", respuesta: "Lo básico es papel, carpetas, una libreta, esferos, notas adhesivas, grapadora y clips. Con eso puedes organizar documentos y tomar notas desde el primer día." },
      { pregunta: "¿Cómo organizo mis documentos?", respuesta: "Usa carpetas rotuladas por tema o por fecha, separa lo pendiente de lo resuelto y revisa el archivo cada cierto tiempo para descartar lo que ya no necesitas." },
      { pregunta: "¿Conviene comprar papel por resma?", respuesta: "Sí, si imprimes con frecuencia: normalmente sale más económico que comprar hojas sueltas y evitas quedarte sin papel a mitad de un trabajo." },
    ],
  },
  {
    slug: "material-para-manualidades-y-arte",
    titulo: "Material para manualidades y arte: ideas para niños y adultos",
    descripcion: "Qué materiales de arte y manualidades comprar para empezar: colores, pegantes, pinturas, papeles y consejos para trabajos escolares creativos.",
    categoria: "Arte y manualidades",
    fecha: "2026-12-01",
    minutos: 4,
    secciones: [
      {
        titulo: "Lo básico para empezar",
        parrafos: ["Con pocos materiales puedes hacer muchísimas cosas:"],
        lista: [
          "Colores de madera y marcadores lavables para los más pequeños.",
          "Pegante en barra, pegante líquido y cinta para unir papel y cartón.",
          "Tijeras de punta redonda para niños, y tijeras de precisión para adultos.",
          "Cartulina, papel iris y papel crepé para recortar y decorar.",
          "Pinturas (vinilos o temperas) y pinceles de distintos tamaños.",
        ],
      },
      {
        titulo: "Pinturas y pegantes: elige según el trabajo",
        parrafos: [
          "Las temperas se lavan con facilidad y son ideales para niños. Los vinilos cubren mejor y resisten más, pero manchan la ropa: usa delantal y cubre la mesa.",
          "El pegante en barra es limpio para papel; el líquido pega mejor materiales gruesos como cartón, aunque exige más tiempo de secado.",
        ],
      },
      {
        titulo: "Consejos para trabajos escolares creativos",
        parrafos: [
          "Planea el trabajo en un boceto antes de pegar. Reúne todos los materiales antes de empezar y deja secar cada capa de pegante o pintura.",
          "Y si trabajas con niños, elige materiales no tóxicos y supervisa el uso de tijeras y pegantes fuertes.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Qué pintura es mejor para niños?", respuesta: "La tempera: es lavable, se limpia con facilidad y es segura para los más pequeños. Los vinilos son mejores para trabajos más duraderos, con supervisión." },
      { pregunta: "¿Qué pegante uso para cartón?", respuesta: "El pegante líquido o de contacto escolar funciona mejor para cartón y materiales gruesos. El de barra es suficiente para papel y cartulina." },
      { pregunta: "¿Qué materiales básicos necesito para manualidades?", respuesta: "Colores, tijeras, pegante, cartulina o papel de colores, cinta y algo de pintura. Con eso puedes hacer una gran variedad de trabajos." },
    ],
  },
  {
    slug: "como-ahorrar-en-utiles-escolares",
    titulo: "Cómo ahorrar en útiles escolares sin sacrificar calidad",
    descripcion: "Consejos prácticos para gastar menos en útiles escolares: planear la compra, reutilizar, comprar por paquetes y elegir bien dónde invertir.",
    categoria: "Útiles escolares",
    fecha: "2026-12-01",
    minutos: 3,
    secciones: [
      {
        titulo: "Planea antes de comprar",
        parrafos: [
          "Haz una lista con lo que realmente necesitas y revisa lo que ya tienes en casa. Compras impulsivas y artículos repetidos son los gastos que más se pueden evitar.",
          "Fija un presupuesto y respétalo: es más fácil si compras por categorías (cuadernos, escritura, arte) en vez de todo al mismo tiempo.",
        ],
      },
      {
        titulo: "Dónde conviene invertir y dónde ahorrar",
        parrafos: ["No todo se justifica comprarlo de la mejor calidad:"],
        lista: [
          "Invierte en lo que dura: morral, estuche, tijeras y colores resistentes.",
          "Ahorra en lo que se gasta o se pierde rápido: borradores, sacapuntas y reglas básicas.",
          "Compra por paquetes lo que se usa mucho: lápices, esferos y hojas.",
          "Reutiliza cuadernos con hojas libres y carpetas en buen estado.",
        ],
      },
      {
        titulo: "Hábitos que alargan la vida de los útiles",
        parrafos: [
          "Enseña a los niños a cerrar los marcadores y a guardar los colores. Un marcador sin tapa se seca en pocos días.",
          "Marca cada útil con el nombre y revisa el estuche cada semana: así detectas qué falta antes de que haga falta de verdad.",
        ],
      },
    ],
    preguntas: [
      { pregunta: "¿Cómo gastar menos en útiles escolares?", respuesta: "Planea con la lista oficial, reutiliza lo que ya tienes, compra por paquetes lo que se gasta rápido y compara antes de decidir." },
      { pregunta: "¿Vale la pena comprar útiles de marca?", respuesta: "En artículos que duran todo el año, como colores, tijeras y morral, una buena calidad suele rendir más. En artículos que se pierden, una opción básica es suficiente." },
      { pregunta: "¿Cómo evito que se pierdan los útiles?", respuesta: "Escribe el nombre en cada útil y revisa el estuche con frecuencia. Así se devuelven más fácil y notas pronto lo que falta." },
    ],
  },
];

export const guiaPorSlug = (slug: string) => GUIAS.find((g) => g.slug === slug);

export const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
