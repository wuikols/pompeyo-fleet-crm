"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { ReceiptText, CheckCircle, Save } from "lucide-react";
import { activeFolio } from "@/lib/quote-helpers";

export default function NotaVentaTab({ clientId, onCompleted }: { clientId: string; onCompleted?: () => void }) {
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFolio, setEditFolio] = useState("");

  useEffect(() => {
    fetchNotes();
  }, [clientId]);

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sales-notes?clientId=${clientId}`);
      if (res.ok) {
        const data = await res.json();
        setNotes(data);
      }
    } catch (error) {
      console.error("Error fetching notes:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (id: string) => {
    try {
      const res = await fetch(`/api/sales-notes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completada" }),
      });
      if (res.ok) {
        fetchNotes();
        onCompleted?.();
      }
    } catch (error) {
      console.error("Error updating note:", error);
    }
  };

  const handleSaveFolio = async (id: string) => {
    try {
      const res = await fetch(`/api/sales-notes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folio: editFolio }),
      });
      if (res.ok) {
        setEditingId(null);
        fetchNotes();
      }
    } catch (error) {
      console.error("Error updating note:", error);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Cargando Notas de Venta...</div>;

  return (
    <div className="space-y-4">
      {notes.length === 0 ? (
        <div className="text-center py-12 bg-dark-surface/40 rounded-xl border border-dashed border-dark-border">
          <ReceiptText className="mx-auto h-12 w-12 text-slate-500 mb-3" />
          <h3 className="text-lg font-medium text-white">No hay Notas de Venta</h3>
          <p className="text-slate-400 text-sm mt-1">
            Las Notas de Venta se generan desde la pestaña de Órdenes de Compra.
          </p>
        </div>
      ) : (
        notes.map((note) => (
          <div key={note.id} className={`bg-glass-gradient border rounded-xl p-5 shadow-glass backdrop-blur-xl transition-shadow ${note.status === 'completada' ? 'border-green-500/30' : 'border-dark-border'}`}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-3">
                  {editingId === note.id ? (
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        value={editFolio} 
                        onChange={(e) => setEditFolio(e.target.value)} 
                        className="bg-slate-900/50 border border-dark-border rounded px-2 py-1 text-lg font-bold w-32 focus:ring-2 focus:ring-corporate-blue text-white outline-none"
                      />
                      <button onClick={() => handleSaveFolio(note.id)} className="p-1.5 bg-corporate-blue/20 text-corporate-blueLight rounded hover:bg-corporate-blue/40 transition-colors"><Save size={16}/></button>
                      <button onClick={() => setEditingId(null)} className="text-xs text-slate-400 underline hover:text-white transition-colors">Cancelar</button>
                    </div>
                  ) : (
                    <h3 className="text-lg font-bold text-white flex items-center gap-2 cursor-pointer hover:text-corporate-blueLight group transition-colors" onClick={() => { setEditingId(note.id); setEditFolio(note.folio); }} title="Clic para editar folio">
                      {note.folio} <span className="text-xs font-bold uppercase tracking-wider text-corporate-blueLight opacity-0 group-hover:opacity-100 transition-opacity">Editar</span>
                    </h3>
                  )}
                  <span className={`text-xs px-2 py-0.5 rounded-md font-bold tracking-wider uppercase border ${
                    note.status === 'completada' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                  }`}>
                    {note.status === 'completada' ? 'Completada' : 'Generada (Pendiente)'}
                  </span>
                </div>
                <p className="text-sm text-slate-400 font-medium mt-1">
                  Origen: OC <span className="text-corporate-blueLight">{note.purchaseOrder?.folio}</span> / Proyecto <span className="text-corporate-blueLight">{activeFolio(note.quoteProject)}</span>
                </p>
              </div>
              <div className="text-right text-xs text-slate-500 font-medium">
                Creada: {format(new Date(note.createdAt), "dd MMM yyyy")}
              </div>
            </div>

            <div className="bg-dark-surface/30 border border-dark-border p-4 rounded-xl mt-2 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="flex-1 space-y-1">
                 <p className="text-xs text-slate-400 uppercase tracking-wide font-bold">Resumen Financiero (Estimado)</p>
                 <div className="flex items-end gap-4">
                   <div>
                     <p className="text-xs text-slate-400">Monto Neto</p>
                     <p className="font-semibold text-slate-300">${note.amount.toLocaleString()}</p>
                   </div>
                   <div className="text-xl font-light text-slate-600">/</div>
                   <div>
                     <p className="text-xs text-slate-400">Total (IVA incl.)</p>
                     <p className="font-bold text-corporate-blueLight text-lg">${Math.round(note.amount * 1.19).toLocaleString()}</p>
                   </div>
                 </div>
              </div>

              <div className="flex-shrink-0">
                {note.status === "completada" ? (
                  <div className="flex items-center gap-2 text-green-400 bg-green-500/10 px-4 py-2 rounded-lg border border-green-500/20 font-bold">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium text-sm">Venta Completada</span>
                    {note.completedAt && <span className="text-xs opacity-70 ml-2 font-normal">({format(new Date(note.completedAt), "dd/MM")})</span>}
                  </div>
                ) : (
                  <button 
                    onClick={() => handleComplete(note.id)}
                    className="flex items-center gap-2 px-6 py-2 bg-green-500/20 border border-green-500/30 text-green-400 rounded-lg font-bold hover:bg-green-500/40 shadow-sm transition-all"
                  >
                    <CheckCircle className="h-4 w-4" />
                    Marcar Venta Completada
                  </button>
                )}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
