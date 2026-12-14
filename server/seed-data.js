// Datos del plan inicial. Los macros son ESTIMACIONES orientativas
// (tablas BEDCA/etiquetas habituales en España), no mediciones.
'use strict';

const profile = {
  nombre: '',
  peso_inicial: 75, // valor de ejemplo: cada usuario lo ajusta en Ajustes
  objetivo: 'Ganar masa muscular (brazos grandes y espalda marcada)',
  kcal_min: 2900,
  kcal_max: 3050,
  prot_min: 145,
  prot_max: 165,
  factor: 1.0,
};

const zone = {
  ciudad: 'Madrid', // zona de ejemplo: editable en la cabecera o en Ajustes
  cp: '',
  barrio: '',
  supermercados: ['mercadona', 'lidl', 'carrefour', 'eroski', 'aldi'],
};

// m(day, slot, origin_type, origin_label, description, [kcal, prot, carbs, fat])
const m = (day, slot, origin_type, origin_label, description, [kcal, protein, carbs, fat]) =>
  ({ day, slot, origin_type, origin_label, description, kcal, protein, carbs, fat });

const meals = [
  // Lunes
  m(0, 'desayuno', 'fresco', 'Fresco', 'Porridge de avena (90 g avena + 300 ml leche), 1 plátano, 1 cucharada colmada de crema de cacahuete.', [757, 28, 98, 26]),
  m(0, 'comida', 'bloque1', 'Táper Bloque 1', 'Arroz (135 g en seco), 200 g pollo, brócoli, 1 cucharada AOVE.', [880, 53, 112, 22]),
  m(0, 'merienda', 'fresco', 'Fresco', '2 yogures griegos (250 g), 30 g nueces, 1 plátano.', [645, 16, 43, 46]),
  m(0, 'cena', 'mixto', 'Táper Bloque 1 + fresco', 'Patatas asadas/cocidas (300 g), 200 g pollo, verdura, 1 huevo a la plancha o cocido.', [670, 56, 58, 21]),
  // Martes
  m(1, 'desayuno', 'fresco', 'Fresco', '3 tostadas de pan integral, 4 huevos revueltos, chorrito de AOVE, 1 vaso grande de leche.', [755, 43, 52, 38]),
  m(1, 'comida', 'bloque1', 'Táper Bloque 1', 'Arroz (135 g en seco), 200 g pollo, verdura, 1 cucharada AOVE.', [880, 53, 112, 22]),
  m(1, 'merienda', 'fresco', 'Fresco', 'Batido calórico (300 ml leche, 1 plátano, 60 g avena, 1 cucharada crema de cacahuete).', [643, 24, 80, 24]),
  m(1, 'cena', 'bloque1', 'Táper Bloque 1', 'Patatas (300 g), 200 g pollo, salteado de verduras con AOVE.', [640, 50, 58, 21]),
  // Miércoles
  m(2, 'desayuno', 'fresco', 'Fresco', 'Bol de yogur griego (250 g), 80 g avena, 1 plátano, 30 g frutos secos.', [934, 28, 91, 48]),
  m(2, 'comida', 'bloque1', 'Táper Bloque 1', 'Arroz (135 g en seco), 200 g pollo, verdura, 1 cucharada AOVE.', [880, 53, 112, 22]),
  m(2, 'merienda', 'fresco', 'Fresco', 'Bocadillo grande de pan integral con 2 latas de atún y AOVE.', [590, 44, 66, 17]),
  m(2, 'cena', 'rapida', 'Rápida 5 min + Táper patata', 'Tortilla de 3 huevos con 1 lata de atún + 300 g patata del táper mediano.', [570, 39, 51, 21]),
  // Jueves
  m(3, 'desayuno', 'fresco', 'Fresco', 'Tortitas rápidas (3 huevos, 1 plátano, 70 g avena) con crema de cacahuete.', [716, 33, 72, 30]),
  m(3, 'comida', 'bloque2', 'Táper Bloque 2', 'Macarrones (140 g en seco) con 225 g carne picada y tomate natural + AOVE.', [1100, 62, 107, 44]),
  m(3, 'merienda', 'fresco', 'Fresco', '2 yogures griegos (250 g), 30 g nueces, 1 plátano.', [645, 16, 43, 46]),
  m(3, 'cena', 'rapida', 'Rápida 10 min', 'Lentejas salteadas (1 bote grande cocidas con ajo/tomate rápido y 2 huevos duros o a la plancha).', [550, 42, 55, 12]),
  // Viernes
  m(4, 'desayuno', 'fresco', 'Fresco', 'Porridge de avena (90 g avena + 300 ml leche), 1 plátano, 30 g frutos secos.', [822, 29, 99, 32]),
  m(4, 'comida', 'bloque2', 'Táper Bloque 2', 'Macarrones (140 g en seco) con 225 g carne picada y tomate natural + AOVE.', [1100, 62, 107, 44]),
  m(4, 'merienda', 'fresco', 'Fresco', '3 tostadas de pan integral con crema de cacahuete y 1 vaso grande de leche (o 2 yogures griegos).', [450, 23, 54, 16]),
  m(4, 'cena', 'bloque2', 'Táper Bloque 2', 'Patatas (300 g), 200 g pollo, verdura, 1 cucharada AOVE.', [640, 50, 58, 21]),
  // Sábado
  m(5, 'desayuno', 'fresco', 'Fresco', '4 huevos revueltos, 3 tostadas de pan integral, 1 plátano.', [670, 34, 65, 28]),
  m(5, 'comida', 'bloque2', 'Táper Bloque 2', 'Arroz (140 g en seco), 200 g pollo, verduras salteadas y 1 huevo revuelto al calentar.', [975, 59, 116, 32]),
  m(5, 'merienda', 'fresco', 'Fresco', 'Batido calórico (300 ml leche, 1 plátano, 60 g avena, 1 cucharada crema de cacahuete).', [643, 24, 80, 24]),
  m(5, 'cena', 'bloque2', 'Táper Bloque 2', 'Patatas (300 g), 200 g pollo, verdura con AOVE.', [640, 50, 58, 21]),
  // Domingo
  m(6, 'desayuno', 'fresco', 'Fresco', 'Bol de yogur griego (250 g), 80 g avena, 1 plátano, 30 g frutos secos.', [934, 28, 91, 48]),
  m(6, 'comida', 'bloque2', 'Táper Bloque 2', 'Arroz (140 g en seco), 200 g pollo, verduras, 1 cucharada AOVE.', [900, 53, 116, 22]),
  m(6, 'merienda', 'fresco', 'Fresco', 'Bocadillo de pan integral con 2 latas de atún y 1 huevo duro (o tortilla de 2 huevos).', [575, 50, 66, 12]),
  m(6, 'cena', 'rapida', 'Rápida 10 min', '150 g carne picada restante a la plancha tipo hamburguesa casera con 300 g patata cocida/asada, tomate y AOVE.', [630, 35, 55, 30]),
];

const blocks = [
  {
    code: 'bloque1',
    name: 'Bloque 1',
    cook_day: 'Domingo',
    covers: 'Lunes – Miércoles',
    summary: 'Cocer 400 g arroz en seco; cocer/asar 900 g patatas; hacer 1,1 kg pollo; saltear/cocer 1 bolsa de verdura congelada. Enfriar 20–30 min sin tapar antes de tapar y refrigerar.',
    steps: [
      ['prep', 'Preparar la cocina', 'Horno a 200 °C para las patatas, agua al fuego para el arroz y los táperes limpios a mano.', 10],
      ['coccion', 'Patatas: 900 g', 'Lavar y cortar en dados de 2–3 cm. Asar 35–40 min a 200 °C con sal y especias (o cocer 20–25 min en agua con sal).', 40],
      ['coccion', 'Arroz: 400 g en seco', 'Cocer en agua con sal 12–15 min (basmati 10–12 min). Escurrir y extender.', 15],
      ['coccion', 'Pollo: 1,1 kg', 'En tiras o dados, a la plancha por tandas 6–8 min o al horno 20–25 min junto a las patatas. Debe quedar hecho por dentro (75 °C).', 25],
      ['coccion', 'Verdura: 1 bolsa congelada', 'Saltear o cocer al vapor 8–10 min sin pasarla, que luego se recalienta.', 10],
      ['enfriado', 'Enfriar sin tapar', 'Todo extendido y SIN TAPAR 20–30 min. Que no pase de 2 h a temperatura ambiente.', 25],
      ['reparto', 'Repartir en táperes', 'Pollo cocinado en 5 partes iguales (≈ 200 g cada una). Ver reparto por tamaños abajo.', 0],
      ['reparto', 'Tapar, etiquetar y nevera', 'Tapar ya fríos, poner el día en cada tapa y a la nevera (0–4 °C). Consumir en 3–4 días.', 0],
    ],
    containers: [
      [1040, 3, 'Arroz (≈ 1/3 del total) + 200 g pollo + verdura', 'Comida Lun, Mar, Mié'],
      [800, 2, '300 g patata + 200 g pollo + verdura', 'Cena Lun, Mar'],
      [520, 1, '300 g patata', 'Cena Mié (tortilla de atún)'],
    ],
  },
  {
    code: 'bloque2',
    name: 'Bloque 2',
    cook_day: 'Miércoles tarde/noche',
    covers: 'Jueves – Domingo',
    summary: 'Cocer 280 g pasta y 280 g arroz en seco; cocer/asar 900 g patatas; sofreír 600 g carne picada con cebolla, ajo y tomate triturado natural (reservando 150 g para la hamburguesa del domingo); hacer 900 g pollo restante. Enfriar 20–30 min sin tapar y guardar en nevera.',
    steps: [
      ['prep', 'Reservar 150 g de picada cruda', 'Separarla antes de cocinar, al táper de 310 ml y al congelador. Pasarla a la nevera el sábado por la noche para la cena del domingo.', 5],
      ['coccion', 'Patatas: 900 g', 'Dados de 2–3 cm, asar 35–40 min a 200 °C (o cocer 20–25 min).', 40],
      ['coccion', 'Pasta: 280 g en seco', 'Cocer 1–2 min menos de lo que indique el paquete: al recalentar termina de hacerse.', 11],
      ['coccion', 'Arroz: 280 g en seco', 'Cocer 12–15 min en agua con sal, escurrir y extender.', 15],
      ['coccion', 'Sofrito con 450 g de picada', 'Pochar 2 cebollas y ajo 8 min, dorar la carne 8–10 min, añadir el tomate triturado natural y cocer 15 min.', 30],
      ['coccion', 'Pollo: 900 g', 'A la plancha por tandas 6–8 min o al horno 20–25 min con las patatas.', 25],
      ['coccion', 'Verdura: 2.ª bolsa congelada', 'Saltear o al vapor 8–10 min.', 10],
      ['enfriado', 'Enfriar sin tapar', 'Todo extendido y SIN TAPAR 20–30 min antes de tapar.', 25],
      ['reparto', 'Repartir en táperes', 'Pasta y arroz en 2 partes cada uno; pollo en 4 raciones de ≈ 200 g. Ver reparto por tamaños abajo.', 0],
      ['reparto', 'Tapar y nevera', 'A la nevera ya fríos. Los táperes de sábado y domingo se pueden congelar y pasar a la nevera la noche anterior.', 0],
    ],
    containers: [
      [1040, 2, 'Macarrones (140 g en seco) + 225 g picada con tomate', 'Comida Jue, Vie'],
      [1040, 2, 'Arroz (140 g en seco) + 200 g pollo + verdura', 'Comida Sáb, Dom'],
      [800, 2, '300 g patata + 200 g pollo + verdura', 'Cena Vie, Sáb'],
      [520, 1, '300 g patata', 'Cena Dom (hamburguesa)'],
      [310, 1, '150 g carne picada cruda (congelador)', 'Cena Dom'],
    ],
  },
];

// [categoria, nombre, cantidad, precio orientativo | null, opcional]
const shopping = [
  ['proteinas', 'Huevos', '30 uds (2,5 docenas)', 6.20, 0],
  ['proteinas', 'Pechuga o contramuslos de pollo deshuesados', '2 kg', 13.50, 0],
  ['proteinas', 'Atún al natural o en AOVE', 'Pack 6 latas', 5.50, 0],
  ['proteinas', 'Carne picada', '600 g', 5.50, 0],
  ['proteinas', 'Yogur griego natural o queso fresco batido', '1,5 kg', 4.20, 0],
  ['carbohidratos', 'Copos de avena', '1 kg', 1.50, 0],
  ['carbohidratos', 'Arroz blanco o basmati', '1 kg', 1.60, 0],
  ['carbohidratos', 'Pasta macarrones o espaguetis', '1 kg', 1.40, 0],
  ['carbohidratos', 'Patatas', '2,5 kg', 3.40, 0],
  ['carbohidratos', 'Lentejas o garbanzos cocidos', '1 bote grande (~570 g)', 1.20, 0],
  ['carbohidratos', 'Pan integral / pan de molde integral', '1 barra/paquete grande', 2.00, 0],
  ['frescos', 'Plátanos', '2 kg', 3.20, 0],
  ['frescos', 'Verdura congelada (brócoli, judías verdes o salteado)', '2 bolsas', 3.20, 0],
  ['frescos', 'Tomate triturado natural + 2 cebollas y ajos', '1 bote grande + 2 cebollas + ajos', 2.80, 0],
  ['frescos', 'Crema de cacahuete 100%', '1 bote', 3.00, 0],
  ['frescos', 'Frutos secos al natural (nueces o almendras)', '250 g', 3.20, 0],
  ['despensa', 'Leche entera o semidesnatada', '3 L', 3.00, 0],
  ['despensa', 'AOVE y especias', 'Despensa (reponer si falta)', null, 1],
];

// [code, name, exercises: [slug, name, muscle, sets, reps, rest_s, notes, tempo?]]
const workout = [
  ['A', 'Empuje y tríceps', [
    ['a-flexiones', 'Flexiones (normales, pies elevados o cerradas para tríceps)', 'Pecho, hombro anterior, tríceps', '3–4', '8–15', 120, 'Cuerpo en bloque, codos a unos 45°. Si pasas de 15 reps, eleva los pies o ponte una mochila con peso.'],
    ['a-fondos', 'Fondos entre sillas o banco (o flexiones diamante/en rodillas)', 'Tríceps, pecho inferior', '3–4', '8–12', 90, 'Sillas firmes contra la pared. Baja hasta 90° de codo, hombros lejos de las orejas.'],
    ['a-declinadas', 'Flexiones declinadas (pies en sofá/silla)', 'Pecho superior, hombro', '3', '6–12', 90, 'Cuanto más alto el apoyo, más trabaja el hombro. Core firme, sin hundir la cadera.'],
    ['a-ext-triceps', 'Extensión de tríceps sobre la cabeza (mancuerna o banda)', 'Tríceps (cabeza larga)', '3', '10–15', 75, 'Codos hacia el techo y cerca de la cabeza; estira del todo abajo. Material: mancuerna, garrafa o banda.'],
    ['a-elev-laterales', 'Elevaciones laterales de hombro (mancuernas ligeras, botellas o bandas, controladas)', 'Deltoides lateral', '3', '12–20', 60, 'Sube hasta la altura del hombro sin impulso. Botellas de agua de 1,5 L valen para empezar.'],
  ]],
  ['B', 'Espalda y bíceps', [
    ['b-dominadas', 'Dominadas o remo invertido', 'Dorsal ancho, bíceps', '3–4', '5–12', 120, 'Barra de puerta, o remo invertido bajo una mesa muy robusta. Pecho hacia la barra, escápulas atrás y abajo.'],
    ['b-remo-una-mano', 'Remo a una mano con mancuerna/mochila o remo con banda elástica', 'Dorsal, romboides, trapecio medio', '3–4', '8–12 por lado', 90, 'Mano y rodilla apoyadas en silla o sofá. Lleva el codo hacia la cadera, no hacia arriba.'],
    ['b-pullover', 'Pullover con mancuerna/banda o remo con agarre abierto', 'Dorsal, redondo mayor', '3', '10–15', 75, 'Brazos casi rectos y movimiento amplio sin molestias de hombro.'],
    ['b-curl', 'Curl de bíceps (mancuerna o banda, bajada lenta 2–3 s)', 'Bíceps', '3–4', '8–15', 75, 'Codos pegados al cuerpo, sin balanceo. La bajada lenta es la que cuenta.', '3 s bajada'],
    ['b-curl-martillo', 'Curl martillo (palmas enfrentadas)', 'Braquial, braquiorradial', '3', '10–15', 60, 'Palmas mirándose durante todo el recorrido; da grosor al brazo.'],
  ]],
  ['C', 'Piernas y cuerpo completo', [
    ['c-sentadilla', 'Sentadillas (búlgaras, con mancuerna/mochila o goblet squat)', 'Cuádriceps, glúteo', '3–4', '8–15', 120, 'Búlgara: pie de atrás en una silla, torso algo inclinado. Goblet: peso pegado al pecho.'],
    ['c-peso-muerto-rumano', 'Peso muerto rumano a una pierna o con mancuernas/mochila', 'Isquiosurales, glúteo, lumbar', '3', '8–12', 90, 'Cadera atrás, espalda neutra, rodillas un poco flexionadas. Para cuando notes estirar los isquios.'],
    ['c-zancadas', 'Zancadas/lunges', 'Cuádriceps, glúteo', '3', '8–12 por pierna', 90, 'Paso largo, rodilla de atrás casi al suelo, torso recto.'],
    ['c-plancha', 'Plancha abdominal o elevaciones de piernas', 'Core', '3', '30–60 s (o 10–15 reps)', 60, 'Glúteos apretados y sin arquear la zona lumbar.', 'Isométrico / controlado'],
  ]],
];

const training = {
  weekdays: [0, 2, 4], // Lun, Mié, Vie → A, B, C
  movilidad: [
    'Paseo suave 20–30 min',
    'Movilidad de hombro con palo o toalla: 2 × 10',
    'Gato-camello: 2 × 10',
    'Estiramiento de pectoral en marco de puerta: 2 × 30 s',
    'Rotaciones torácicas a cuatro patas: 2 × 8 por lado',
    'Sentadilla profunda sostenida: 2 × 30 s',
  ],
};

module.exports = { profile, zone, meals, blocks, shopping, workout, training };
