export interface DocTemplate {
  id: string;
  name: string;
  category: "Financiero" | "Legal" | "Otros";
  description: string;
  required: boolean;
}

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: "tpl-1",
    name: "Carpeta Tributaria Electrónica (F29/F30)",
    category: "Financiero",
    description: "Carpeta tributaria completa para solicitar créditos (últimos 24 meses) autorizada ante el SII.",
    required: true,
  },
  {
    id: "tpl-2",
    name: "Estatutos de la Sociedad y Constitución",
    category: "Legal",
    description: "Escritura pública de constitución de sociedad y publicación en el Diario Oficial.",
    required: true,
  },
  {
    id: "tpl-3",
    name: "Vigencia de la Sociedad y Personería",
    category: "Legal",
    description: "Certificado de vigencia de sociedad y personería jurídica del Conservador de Comercio (máx. 60 días).",
    required: true,
  },
  {
    id: "tpl-4",
    name: "Cédula de Identidad de Representantes Legales",
    category: "Legal",
    description: "Copia a color por ambos lados de la cédula del representante legal con firma digital.",
    required: true,
  },
  {
    id: "tpl-5",
    name: "E-RUT / Cédula RUT Electrónica de la Empresa",
    category: "Legal",
    description: "Documento oficial en PDF emitido por el Servicio de Impuestos Internos.",
    required: true,
  },
  {
    id: "tpl-6",
    name: "Acreditación de Domicilio Comercial",
    category: "Otros",
    description: "Contrato de arriendo notarial de la oficina o última patente municipal pagada.",
    required: false,
  },
  {
    id: "tpl-7",
    name: "Último Balance General Auditado",
    category: "Financiero",
    description: "Estado financiero de pérdidas y ganancias firmado por contador colegiado.",
    required: false,
  },
];

export const CATEGORY_COLOR: Record<string, string> = {
  Financiero: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Legal: "bg-violet-500/10 text-violet-400 border-violet-500/20",
  Otros: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};
