export interface ComunaOption { name: string }
export interface ProvinciaOption { name: string; comunas: ComunaOption[] }
export interface RegionOption { name: string; provincias: ProvinciaOption[] }

export const CHILE_REGIONES: RegionOption[] = [
  {
    name: "Arica y Parinacota",
    provincias: [
      { name: "Arica", comunas: [{ name: "Arica" }, { name: "Camarones" }] },
      { name: "Parinacota", comunas: [{ name: "Putre" }, { name: "General Lagos" }] },
    ],
  },
  {
    name: "Tarapacá",
    provincias: [
      { name: "Iquique", comunas: [{ name: "Iquique" }, { name: "Alto Hospicio" }] },
      { name: "Tamarugal", comunas: [{ name: "Pozo Almonte" }, { name: "Camiña" }, { name: "Colchane" }, { name: "Huara" }, { name: "Pica" }] },
    ],
  },
  {
    name: "Antofagasta",
    provincias: [
      { name: "Antofagasta", comunas: [{ name: "Antofagasta" }, { name: "Mejillones" }, { name: "Sierra Gorda" }, { name: "Taltal" }] },
      { name: "El Loa", comunas: [{ name: "Calama" }, { name: "Ollagüe" }, { name: "San Pedro de Atacama" }] },
      { name: "Tocopilla", comunas: [{ name: "Tocopilla" }, { name: "María Elena" }] },
    ],
  },
  {
    name: "Atacama",
    provincias: [
      { name: "Copiapó", comunas: [{ name: "Copiapó" }, { name: "Caldera" }, { name: "Tierra Amarilla" }] },
      { name: "Chañaral", comunas: [{ name: "Chañaral" }, { name: "Diego de Almagro" }] },
      { name: "Huasco", comunas: [{ name: "Vallenar" }, { name: "Alto del Carmen" }, { name: "Freirina" }, { name: "Huasco" }] },
    ],
  },
  {
    name: "Coquimbo",
    provincias: [
      { name: "Elqui", comunas: [{ name: "La Serena" }, { name: "Coquimbo" }, { name: "Andacollo" }, { name: "La Higuera" }, { name: "Paihuano" }, { name: "Vicuña" }] },
      { name: "Choapa", comunas: [{ name: "Illapel" }, { name: "Canela" }, { name: "Los Vilos" }, { name: "Salamanca" }] },
      { name: "Limarí", comunas: [{ name: "Ovalle" }, { name: "Combarbalá" }, { name: "Monte Patria" }, { name: "Punitaqui" }, { name: "Río Hurtado" }] },
    ],
  },
  {
    name: "Valparaíso",
    provincias: [
      { name: "Valparaíso", comunas: [{ name: "Valparaíso" }, { name: "Casablanca" }, { name: "Concón" }, { name: "Juan Fernández" }, { name: "Puchuncaví" }, { name: "Quintero" }, { name: "Viña del Mar" }] },
      { name: "Isla de Pascua", comunas: [{ name: "Isla de Pascua" }] },
      { name: "Los Andes", comunas: [{ name: "Los Andes" }, { name: "Calle Larga" }, { name: "Rinconada" }, { name: "San Esteban" }] },
      { name: "Petorca", comunas: [{ name: "Cabildo" }, { name: "La Ligua" }, { name: "Papudo" }, { name: "Petorca" }, { name: "Zapallar" }] },
      { name: "Quillota", comunas: [{ name: "Quillota" }, { name: "Calera" }, { name: "Hijuelas" }, { name: "La Cruz" }, { name: "Nogales" }] },
      { name: "San Antonio", comunas: [{ name: "San Antonio" }, { name: "Algarrobo" }, { name: "Cartagena" }, { name: "El Quisco" }, { name: "El Tabo" }, { name: "Santo Domingo" }] },
      { name: "San Felipe de Aconcagua", comunas: [{ name: "San Felipe" }, { name: "Catemu" }, { name: "Llay-Llay" }, { name: "Panquehue" }, { name: "Putaendo" }, { name: "Santa María" }] },
      { name: "Marga Marga", comunas: [{ name: "Quilpué" }, { name: "Limache" }, { name: "Olmué" }, { name: "Villa Alemana" }] },
    ],
  },
  {
    name: "Metropolitana de Santiago",
    provincias: [
      {
        name: "Santiago",
        comunas: [
          { name: "Santiago" }, { name: "Cerrillos" }, { name: "Cerro Navia" }, { name: "Conchalí" },
          { name: "El Bosque" }, { name: "Estación Central" }, { name: "Huechuraba" }, { name: "Independencia" },
          { name: "La Cisterna" }, { name: "La Florida" }, { name: "La Granja" }, { name: "La Pintana" },
          { name: "La Reina" }, { name: "Las Condes" }, { name: "Lo Barnechea" }, { name: "Lo Espejo" },
          { name: "Lo Prado" }, { name: "Macul" }, { name: "Maipú" }, { name: "Ñuñoa" },
          { name: "Pedro Aguirre Cerda" }, { name: "Peñalolén" }, { name: "Providencia" }, { name: "Pudahuel" },
          { name: "Quilicura" }, { name: "Quinta Normal" }, { name: "Recoleta" }, { name: "Renca" },
          { name: "San Joaquín" }, { name: "San Miguel" }, { name: "San Ramón" }, { name: "Vitacura" },
        ],
      },
      { name: "Cordillera", comunas: [{ name: "Puente Alto" }, { name: "Pirque" }, { name: "San José de Maipo" }] },
      { name: "Chacabuco", comunas: [{ name: "Colina" }, { name: "Lampa" }, { name: "Tiltil" }] },
      { name: "Maipo", comunas: [{ name: "San Bernardo" }, { name: "Buin" }, { name: "Calera de Tango" }, { name: "Paine" }] },
      { name: "Melipilla", comunas: [{ name: "Melipilla" }, { name: "Alhué" }, { name: "Curacaví" }, { name: "María Pinto" }, { name: "San Pedro" }] },
      { name: "Talagante", comunas: [{ name: "Talagante" }, { name: "El Monte" }, { name: "Isla de Maipo" }, { name: "Padre Hurtado" }, { name: "Peñaflor" }] },
    ],
  },
  {
    name: "O'Higgins",
    provincias: [
      {
        name: "Cachapoal",
        comunas: [
          { name: "Rancagua" }, { name: "Codegua" }, { name: "Coinco" }, { name: "Coltauco" }, { name: "Doñihue" },
          { name: "Graneros" }, { name: "Las Cabras" }, { name: "Machalí" }, { name: "Malloa" }, { name: "Mostazal" },
          { name: "Olivar" }, { name: "Peumo" }, { name: "Pichidegua" }, { name: "Quinta de Tilcoco" }, { name: "Rengo" },
          { name: "Requínoa" }, { name: "San Vicente" },
        ],
      },
      { name: "Colchagua", comunas: [{ name: "San Fernando" }, { name: "Chépica" }, { name: "Chimbarongo" }, { name: "Lolol" }, { name: "Nancagua" }, { name: "Palmilla" }, { name: "Peralillo" }, { name: "Placilla" }, { name: "Pumanque" }, { name: "Santa Cruz" }] },
      { name: "Cardenal Caro", comunas: [{ name: "Pichilemu" }, { name: "La Estrella" }, { name: "Litueche" }, { name: "Marchigüe" }, { name: "Navidad" }, { name: "Paredones" }] },
    ],
  },
  {
    name: "Maule",
    provincias: [
      { name: "Talca", comunas: [{ name: "Talca" }, { name: "Constitución" }, { name: "Curepto" }, { name: "Empedrado" }, { name: "Maule" }, { name: "Pelarco" }, { name: "Pencahue" }, { name: "Río Claro" }, { name: "San Clemente" }, { name: "San Rafael" }] },
      { name: "Cauquenes", comunas: [{ name: "Cauquenes" }, { name: "Chanco" }, { name: "Pelluhue" }] },
      { name: "Curicó", comunas: [{ name: "Curicó" }, { name: "Hualañé" }, { name: "Licantén" }, { name: "Molina" }, { name: "Rauco" }, { name: "Romeral" }, { name: "Sagrada Familia" }, { name: "Teno" }, { name: "Vichuquén" }] },
      { name: "Linares", comunas: [{ name: "Linares" }, { name: "Colbún" }, { name: "Longaví" }, { name: "Parral" }, { name: "Retiro" }, { name: "San Javier" }, { name: "Villa Alegre" }, { name: "Yerbas Buenas" }] },
    ],
  },
  {
    name: "Ñuble",
    provincias: [
      { name: "Chillán", comunas: [{ name: "Chillán" }, { name: "Chillán Viejo" }] },
      { name: "Diguillín", comunas: [{ name: "Bulnes" }, { name: "El Carmen" }, { name: "Pemuco" }, { name: "Pinto" }, { name: "Quillón" }, { name: "San Ignacio" }, { name: "Yungay" }] },
      { name: "Itata", comunas: [{ name: "Cobquecura" }, { name: "Coelemu" }, { name: "Ninhue" }, { name: "Portezuelo" }, { name: "Quirihue" }, { name: "Ránquil" }, { name: "Trehuaco" }] },
      { name: "Punilla", comunas: [{ name: "Coihueco" }, { name: "Ñiquén" }, { name: "San Carlos" }, { name: "San Fabián" }, { name: "San Nicolás" }] },
    ],
  },
  {
    name: "Biobío",
    provincias: [
      {
        name: "Concepción",
        comunas: [
          { name: "Concepción" }, { name: "Coronel" }, { name: "Chiguayante" }, { name: "Florida" }, { name: "Hualpén" },
          { name: "Hualqui" }, { name: "Lota" }, { name: "Penco" }, { name: "San Pedro de la Paz" }, { name: "Santa Juana" },
          { name: "Talcahuano" }, { name: "Tomé" },
        ],
      },
      { name: "Arauco", comunas: [{ name: "Arauco" }, { name: "Cañete" }, { name: "Contulmo" }, { name: "Curanilahue" }, { name: "Lebu" }, { name: "Los Álamos" }, { name: "Tirúa" }] },
      {
        name: "Biobío",
        comunas: [
          { name: "Los Ángeles" }, { name: "Alto Biobío" }, { name: "Antuco" }, { name: "Cabrero" }, { name: "Laja" },
          { name: "Mulchén" }, { name: "Nacimiento" }, { name: "Negrete" }, { name: "Quilaco" }, { name: "Quilleco" },
          { name: "San Rosendo" }, { name: "Santa Bárbara" }, { name: "Tucapel" }, { name: "Yumbel" },
        ],
      },
    ],
  },
  {
    name: "La Araucanía",
    provincias: [
      {
        name: "Cautín",
        comunas: [
          { name: "Temuco" }, { name: "Carahue" }, { name: "Cholchol" }, { name: "Cunco" }, { name: "Curarrehue" },
          { name: "Freire" }, { name: "Galvarino" }, { name: "Gorbea" }, { name: "Lautaro" }, { name: "Loncoche" },
          { name: "Melipeuco" }, { name: "Nueva Imperial" }, { name: "Padre Las Casas" }, { name: "Perquenco" },
          { name: "Pitrufquén" }, { name: "Pucón" }, { name: "Saavedra" }, { name: "Teodoro Schmidt" },
          { name: "Toltén" }, { name: "Vilcún" }, { name: "Villarrica" },
        ],
      },
      { name: "Malleco", comunas: [{ name: "Angol" }, { name: "Collipulli" }, { name: "Curacautín" }, { name: "Ercilla" }, { name: "Lonquimay" }, { name: "Los Sauces" }, { name: "Lumaco" }, { name: "Purén" }, { name: "Renaico" }, { name: "Traiguén" }, { name: "Victoria" }] },
    ],
  },
  {
    name: "Los Ríos",
    provincias: [
      { name: "Valdivia", comunas: [{ name: "Valdivia" }, { name: "Corral" }, { name: "Lanco" }, { name: "Los Lagos" }, { name: "Máfil" }, { name: "Mariquina" }, { name: "Paillaco" }, { name: "Panguipulli" }] },
      { name: "Ranco", comunas: [{ name: "Futrono" }, { name: "La Unión" }, { name: "Lago Ranco" }, { name: "Río Bueno" }] },
    ],
  },
  {
    name: "Los Lagos",
    provincias: [
      { name: "Llanquihue", comunas: [{ name: "Puerto Montt" }, { name: "Calbuco" }, { name: "Cochamó" }, { name: "Fresia" }, { name: "Frutillar" }, { name: "Llanquihue" }, { name: "Los Muermos" }, { name: "Maullín" }, { name: "Puerto Varas" }] },
      { name: "Chiloé", comunas: [{ name: "Castro" }, { name: "Ancud" }, { name: "Chonchi" }, { name: "Curaco de Vélez" }, { name: "Dalcahue" }, { name: "Puqueldón" }, { name: "Queilén" }, { name: "Quellón" }, { name: "Quemchi" }, { name: "Quinchao" }] },
      { name: "Osorno", comunas: [{ name: "Osorno" }, { name: "Puerto Octay" }, { name: "Puyehue" }, { name: "Río Negro" }, { name: "San Juan de la Costa" }, { name: "San Pablo" }] },
      { name: "Palena", comunas: [{ name: "Chaitén" }, { name: "Futaleufú" }, { name: "Hualaihué" }, { name: "Palena" }] },
    ],
  },
  {
    name: "Aysén del Gral. Carlos Ibáñez del Campo",
    provincias: [
      { name: "Coyhaique", comunas: [{ name: "Coyhaique" }, { name: "Lago Verde" }] },
      { name: "Aysén", comunas: [{ name: "Aysén" }, { name: "Cisnes" }, { name: "Guaitecas" }] },
      { name: "Capitán Prat", comunas: [{ name: "Cochrane" }, { name: "O'Higgins" }, { name: "Tortel" }] },
      { name: "General Carrera", comunas: [{ name: "Chile Chico" }, { name: "Río Ibáñez" }] },
    ],
  },
  {
    name: "Magallanes y la Antártica Chilena",
    provincias: [
      { name: "Magallanes", comunas: [{ name: "Punta Arenas" }, { name: "Laguna Blanca" }, { name: "Río Verde" }, { name: "San Gregorio" }] },
      { name: "Tierra del Fuego", comunas: [{ name: "Porvenir" }, { name: "Primavera" }, { name: "Timaukel" }] },
      { name: "Última Esperanza", comunas: [{ name: "Natales" }, { name: "Torres del Paine" }] },
      { name: "Antártica Chilena", comunas: [{ name: "Cabo de Hornos" }, { name: "Antártica" }] },
    ],
  },
];
