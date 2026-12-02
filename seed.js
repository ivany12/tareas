// Configuración inicial: la carga el dueño una sola vez ("Crear Shivo's Tareas"). Después todo se edita desde Ajustes.
window.TAREAS_SEED = {
 "v": 4,
 "local": "SHIVO'S",
 "turnos": [
  {
   "id": "manana",
   "nombre": "Producción",
   "hora": "08–11"
  },
  {
   "id": "servicio",
   "nombre": "Servicio",
   "hora": "apertura"
  },
  {
   "id": "cierre",
   "nombre": "Cierre",
   "hora": ""
  }
 ],
 "tags": [
  "Faltó insumo",
  "Me interrumpieron",
  "Equipo con falla",
  "Salió mal / se tiró",
  "Más laburo de lo normal",
  "Fue rápido"
 ],
 "staff": [
  {
   "active": true,
   "color": "#F1BB00",
   "id": "ivan",
   "name": "Ivan"
  },
  {
   "active": true,
   "color": "#FF8A3D",
   "id": "maca",
   "name": "Maca"
  },
  {
   "active": true,
   "color": "#4ADE80",
   "id": "eric",
   "name": "Eric"
  },
  {
   "active": true,
   "color": "#4FC3F7",
   "id": "rodri",
   "name": "Rodri"
  },
  {
   "active": true,
   "color": "#B388FF",
   "id": "eze",
   "name": "Eze"
  },
  {
   "active": true,
   "color": "#FF6F91",
   "id": "daiana",
   "name": "Daiana"
  },
  {
   "active": true,
   "color": "#FFFFFF",
   "id": "javi",
   "name": "Javi"
  },
  {
   "active": true,
   "color": "#A7E22E",
   "id": "elvin",
   "name": "Elvin"
  }
 ],
 "tasks": [
  {
   "id": "p_tomate",
   "name": "Lavar y cortar tomates + envasar al vacío",
   "turno": "manana",
   "station": "Cocina",
   "est": 30,
   "unit": "",
   "order": 10,
   "days": [
    2,
    5
   ],
   "active": true,
   "steps": [
    "Lavar los tomates",
    "Cortarlos",
    "Envasar al vacío (aprox. 2 tomates por bolsa)"
   ],
   "photo": "",
   "inLabel": "¿Cuántos tomates vas a cortar?",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 40,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_cebbrun",
   "name": "Lavar y cortar cebolla brunoise + envasar al vacío",
   "turno": "manana",
   "station": "Cocina",
   "est": 40,
   "unit": "",
   "order": 20,
   "days": [
    2,
    5
   ],
   "active": true,
   "steps": [
    "Lavar las cebollas",
    "Cortarlas en brunoise",
    "Envasar al vacío"
   ],
   "photo": "",
   "inLabel": "¿Cuántas cebollas vas a cortar?",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 60,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_cebcar",
   "name": "Cebolla para caramelizar: ½ bolsón cortado, lavado, en batea y enfilmado",
   "turno": "manana",
   "station": "Cocina",
   "est": 25,
   "unit": "",
   "order": 30,
   "days": [
    3,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Cortar las cebollas a la mitad",
    "Lavarlas",
    "Pasarlas a la batea",
    "Enfilmar la batea, lista para caramelizar en el turno"
   ],
   "photo": "",
   "inLabel": "¿Cuántas cebollas vas a cortar? (mínimo esperado: 15)",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 60,
   "stepsMode": "guia",
   "minQty": 15
  },
  {
   "id": "p_alioli",
   "name": "Hacer mamaderas de alioli",
   "turno": "manana",
   "station": "Cocina",
   "est": 25,
   "unit": "",
   "order": 40,
   "days": [
    2,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Preparar el alioli",
    "Llenar las mamaderas"
   ],
   "photo": "",
   "inLabel": "¿Cuántas mamaderas de alioli vas a hacer?",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 4,
   "confirms": [
    "¿Rotulaste las mamaderas?"
   ],
   "stepsMode": "tildar",
   "minQty": 0
  },
  {
   "id": "p_salshivos",
   "name": "Hacer mamaderas de salsa Shivo's",
   "turno": "manana",
   "station": "Cocina",
   "est": 25,
   "unit": "",
   "order": 50,
   "days": [
    3,
    5
   ],
   "active": true,
   "steps": [
    "Preparar la salsa Shivo's",
    "Llenar las mamaderas"
   ],
   "photo": "",
   "inLabel": "¿Cuántas mamaderas de salsa Shivo's vas a hacer?",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 4,
   "stepsMode": "tildar",
   "minQty": 0
  },
  {
   "id": "p_lechuga",
   "name": "Cortar y lavar lechuga",
   "turno": "manana",
   "station": "Cocina",
   "est": 45,
   "unit": "",
   "order": 60,
   "days": [
    2,
    3,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Lavar todas las lechugas recibidas",
    "Cortarlas",
    "Envasarlas"
   ],
   "photo": "",
   "inLabel": "¿Cuántas lechugas recibidas vas a lavar y cortar? (se hacen todas)",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 15,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_rucula",
   "name": "Cortar y lavar rúcula",
   "turno": "manana",
   "station": "Cocina",
   "est": 20,
   "unit": "",
   "order": 70,
   "days": [
    2,
    5
   ],
   "active": true,
   "steps": [
    "Lavar UN solo atado de rúcula",
    "Cortarlo y guardarlo en tupper",
    "El resto de los atados, envueltos en papel"
   ],
   "photo": "",
   "inLabel": "",
   "inUnit": "",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 0,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_crispy",
   "name": "Hacer cebolla crispy",
   "turno": "manana",
   "station": "Cocina",
   "est": 40,
   "unit": "kg",
   "order": 80,
   "days": [
    2,
    3,
    4,
    5
   ],
   "active": false,
   "steps": [
    "Preparar la cebolla",
    "Hacer la cebolla crispy"
   ],
   "photo": "",
   "inLabel": "¿Cuántos kg de cebolla vas a usar?",
   "inUnit": "",
   "yMin": 0.15,
   "yMax": 1.0,
   "outKg": 0,
   "max": 30
  },
  {
   "id": "p_panceta",
   "name": "Cortar panceta y dejar en crudo",
   "turno": "manana",
   "station": "Cocina",
   "est": 20,
   "unit": "",
   "order": 90,
   "days": [
    2,
    3,
    5
   ],
   "active": true,
   "steps": [
    "Cortar la panceta",
    "Guardarla cruda"
   ],
   "photo": "",
   "inLabel": "¿Cuántas piezas de panceta vas a cortar?",
   "inUnit": "u",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 20,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_provoleta",
   "name": "Cortar provoleta",
   "turno": "manana",
   "station": "Cocina",
   "est": 15,
   "unit": "",
   "order": 100,
   "days": [
    2,
    3,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Cortar una horma entera de provoleta"
   ],
   "photo": "",
   "inLabel": "",
   "inUnit": "",
   "yMin": 0,
   "yMax": 0,
   "outKg": 0,
   "max": 0,
   "stepsMode": "guia",
   "minQty": 0
  },
  {
   "id": "p_med120",
   "name": "Hacer medallones de carne de 120 g",
   "turno": "manana",
   "station": "Cocina",
   "est": 40,
   "unit": "u",
   "order": 110,
   "days": [
    2,
    3,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Porcionar la carne",
    "Pesar cada medallón: 120 g",
    "Armar los medallones"
   ],
   "photo": "",
   "inLabel": "¿Cuántos kg de carne vas a usar?",
   "inUnit": "kg",
   "yMin": 0.9,
   "yMax": 1.02,
   "outKg": 0.12,
   "max": 600
  },
  {
   "id": "p_med90",
   "name": "Hacer medallones de carne de 90 g",
   "turno": "manana",
   "station": "Cocina",
   "est": 30,
   "unit": "u",
   "order": 120,
   "days": [
    2,
    3,
    4,
    5
   ],
   "active": true,
   "steps": [
    "Porcionar la carne",
    "Pesar cada medallón: 90 g",
    "Armar los medallones"
   ],
   "photo": "",
   "inLabel": "¿Cuántos kg de carne vas a usar?",
   "inUnit": "kg",
   "yMin": 0.9,
   "yMax": 1.02,
   "outKg": 0.09,
   "max": 600
  },
  {
   "id": "t_conteo",
   "name": "Conteo físico de mercadería (cocina + salón)",
   "turno": "servicio",
   "station": "Depósito",
   "est": 25,
   "unit": "",
   "order": 195,
   "days": [
    2,
    6
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_recibir",
   "name": "Recibir mercadería y cargar stock en Fudo",
   "turno": "servicio",
   "station": "Depósito",
   "est": 15,
   "unit": "",
   "order": 200,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_apertura",
   "name": "Apertura: plancha, freidoras y temperaturas",
   "turno": "servicio",
   "station": "Cocina",
   "est": 10,
   "unit": "",
   "order": 210,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_mise",
   "name": "Mise en place de la línea",
   "turno": "servicio",
   "station": "Línea",
   "est": 20,
   "unit": "",
   "order": 220,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_salon",
   "name": "Armar salón (mesas, cartas, barra)",
   "turno": "servicio",
   "station": "Salón",
   "est": 15,
   "unit": "",
   "order": 230,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_pan",
   "name": "Control de pan: fecha, estado y descartes",
   "turno": "servicio",
   "station": "Depósito",
   "est": 5,
   "unit": "pan",
   "order": 240,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_cconteo",
   "name": "Conteo rápido: carne 120, pan y mila",
   "turno": "cierre",
   "station": "Depósito",
   "est": 10,
   "unit": "",
   "order": 300,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_mermas",
   "name": "Cargar mermas del día en Fudo (con motivo)",
   "turno": "cierre",
   "station": "Cocina",
   "est": 5,
   "unit": "",
   "order": 310,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_plancha",
   "name": "Limpieza de plancha y mesada",
   "turno": "cierre",
   "station": "Cocina",
   "est": 30,
   "unit": "",
   "order": 320,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_freidoras",
   "name": "Limpieza de freidoras",
   "turno": "cierre",
   "station": "Cocina",
   "est": 30,
   "unit": "",
   "order": 330,
   "days": [
    3,
    6
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_campana",
   "name": "Limpieza profunda de campana",
   "turno": "cierre",
   "station": "Cocina",
   "est": 60,
   "unit": "",
   "order": 340,
   "days": [
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_csalon",
   "name": "Cierre de salón y baños",
   "turno": "cierre",
   "station": "Salón",
   "est": 20,
   "unit": "",
   "order": 350,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  },
  {
   "id": "t_basura",
   "name": "Basura y orden del depósito",
   "turno": "cierre",
   "station": "Depósito",
   "est": 10,
   "unit": "",
   "order": 360,
   "days": [
    2,
    3,
    4,
    5,
    6,
    0
   ],
   "active": false,
   "photo": ""
  }
 ],
 "items": [
  {
   "id": "tomate",
   "name": "Tomate",
   "unit": "kg",
   "max": 100
  },
  {
   "id": "cebolla",
   "name": "Cebolla",
   "unit": "kg",
   "max": 100
  },
  {
   "id": "lechuga",
   "name": "Lechuga",
   "unit": "kg",
   "max": 40
  },
  {
   "id": "rucula",
   "name": "Rúcula",
   "unit": "kg",
   "max": 20
  },
  {
   "id": "panceta",
   "name": "Panceta",
   "unit": "kg",
   "max": 30
  },
  {
   "id": "provoleta",
   "name": "Provoleta",
   "unit": "kg",
   "max": 30
  },
  {
   "id": "carne",
   "name": "Carne",
   "unit": "kg",
   "max": 150
  },
  {
   "id": "pan",
   "name": "Pan",
   "unit": "pan",
   "max": 600
  },
  {
   "id": "papas",
   "name": "Papas",
   "unit": "kg",
   "max": 150
  },
  {
   "id": "cheddar",
   "name": "Cheddar",
   "unit": "u",
   "max": 1000
  },
  {
   "id": "milapollo",
   "name": "Mila de pollo",
   "unit": "u",
   "max": 200
  }
 ],
 "proveedores": [
  "Verdulería",
  "Carnicería",
  "Panadería",
  "Distribuidora",
  "Otro proveedor"
 ]
};
