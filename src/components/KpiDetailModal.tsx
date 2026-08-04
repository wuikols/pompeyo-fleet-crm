import { X } from "lucide-react";

type KpiDetailModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: any[];
  type: "clients" | "quotes" | "activities";
};

export default function KpiDetailModal({ isOpen, onClose, title, data, type }: KpiDetailModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-2xl border rounded-[1.25rem] shadow-glass flex flex-col max-h-[85vh] animate-in slide-in-from-bottom-4 duration-300"
        style={{ background: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b shrink-0" style={{ borderColor: "var(--card-border)" }}>
          <h2 className="text-xl font-bold" style={{ color: "var(--heading-text)" }}>{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-500/10 transition-colors" style={{ color: "var(--muted-text)" }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
          {data.length === 0 ? (
            <p className="text-center py-8" style={{ color: "var(--muted-text)" }}>No hay registros para este período.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {data.map((item, i) => (
                <div key={item.id || i} className="p-4 rounded-xl border transition-colors shadow-sm" style={{ background: "var(--input-bg)", borderColor: "var(--card-border)" }}>
                  {type === "clients" && (
                    <div>
                      <p className="font-semibold" style={{ color: "var(--heading-text)" }}>{item.name}</p>
                      <div className="flex justify-between items-center mt-1">
                        <p className="text-xs" style={{ color: "var(--muted-text)" }}>Fecha: {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'N/A'}</p>
                        <p className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500">
                          {item.owner?.name ? `Asignado a ${item.owner.name}` : (item.creator?.name ? `Creado por ${item.creator.name}` : 'Sin asignar')}
                        </p>
                      </div>
                    </div>
                  )}
                  {type === "quotes" && (
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold" style={{ color: "var(--heading-text)" }}>{item.client?.name || "Cotización"}</p>
                        <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                          {item.vehicleCount} Vehículo(s) · {item.status}
                        </p>
                        <p className="text-[10px] font-medium mt-2 px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500 inline-block">
                          Cotizado por {item.creator?.name || item.user?.name || "Desconocido"}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-corporate-blue">
                        {new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(item.amount || 0)}
                      </span>
                    </div>
                  )}
                  {type === "activities" && (
                    <div>
                      <div className="flex justify-between items-start">
                        <p className="font-semibold" style={{ color: "var(--heading-text)" }}>{item.type} · {item.client?.name || item.opportunity?.client?.name || 'N/A'}</p>
                        <p className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500">
                          Realizada por {item.user?.name || item.user || "Desconocido"}
                        </p>
                      </div>
                      <p className="text-xs mt-1" style={{ color: "var(--muted-text)" }}>
                        Fecha: {new Date(item.date).toLocaleString()}
                      </p>
                      {item.description && (
                        <p className="text-xs mt-2 p-2 rounded-lg" style={{ background: "var(--card-bg)", color: "var(--heading-text)", border: "1px solid var(--card-border)" }}>{item.description}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
