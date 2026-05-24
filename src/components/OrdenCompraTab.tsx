"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { FileText, Upload, AlertCircle, CheckCircle, Download, FilePlus } from "lucide-react";
import { activeFolio } from "@/lib/quote-helpers";

export default function OrdenCompraTab({ clientId }: { clientId: string }) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
  }, [clientId]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/purchase-orders?clientId=${clientId}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (orderId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`/api/purchase-orders/${orderId}/file`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) fetchOrders();
    } catch (error) {
      console.error("Error uploading file:", error);
    }
  };

  const handleNoDocToggle = async (orderId: string, current: boolean) => {
    try {
      const res = await fetch(`/api/purchase-orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noDocumentation: !current }),
      });
      if (res.ok) fetchOrders();
    } catch (error) {
      console.error("Error updating order:", error);
    }
  };

  const generateSalesNote = async (orderId: string, quoteProjectId: string) => {
    try {
      const res = await fetch(`/api/sales-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, quoteProjectId, purchaseOrderId: orderId }),
      });
      if (res.ok) {
        fetchOrders(); // refresh to show the link to sales note
        alert("Nota de venta generada exitosamente.");
      }
    } catch (error) {
      console.error("Error generating sales note:", error);
    }
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Cargando Órdenes de Compra...</div>;

  return (
    <div className="space-y-4">
      {orders.length === 0 ? (
        <div className="text-center py-12 bg-dark-surface/40 rounded-xl border border-dashed border-dark-border">
          <FileText className="mx-auto h-12 w-12 text-slate-500 mb-3" />
          <h3 className="text-lg font-medium text-white">No hay Órdenes de Compra</h3>
          <p className="text-slate-400 text-sm mt-1">
            Las OC se generan automáticamente cuando apruebas un proyecto de cotización.
          </p>
        </div>
      ) : (
        orders.map((order) => (
          <div key={order.id} className="bg-glass-gradient border border-dark-border rounded-xl p-5 shadow-glass backdrop-blur-xl">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  {order.folio}
                  <span className={`text-xs px-2 py-0.5 rounded-md font-bold tracking-wider border uppercase ${
                    order.status === 'recibida' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                    order.status === 'sin_documentacion' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                    'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                  }`}>
                    {order.status === 'recibida' ? 'Recibida' :
                     order.status === 'sin_documentacion' ? 'Sin Documentación' :
                     'Pendiente'}
                  </span>
                </h3>
                <p className="text-sm text-slate-400 mt-1 font-medium">
                  Origen: <span className="text-corporate-blueLight">{activeFolio(order.quoteProject)}</span> - {order.quoteProject?.name}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500 font-medium">
                Creada: {format(new Date(order.createdAt), "dd MMM yyyy")}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-dark-surface/30 border border-dark-border p-4 rounded-xl mt-2">
              {/* Columna Izquierda: Documento */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-2">Documentación del Cliente</h4>
                
                {order.fileData || order.fileName ? (
                  <div className="flex items-center gap-3 p-3 bg-slate-900/50 border border-dark-border rounded-lg">
                    <CheckCircle className="h-5 w-5 text-green-400 shrink-0" />
                    <span className="text-sm text-white flex-1 truncate">{order.fileName}</span>
                    <a href={`/api/purchase-orders/${order.id}/file`} target="_blank" rel="noopener noreferrer" className="p-2 bg-slate-800 hover:bg-slate-700 transition-colors rounded-md text-slate-300">
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className={`flex flex-col items-center justify-center p-4 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${order.noDocumentation ? 'bg-slate-800/50 border-dark-border opacity-50 pointer-events-none' : 'bg-slate-900/50 border-corporate-blue/30 hover:border-corporate-blue/50 hover:bg-corporate-blue/10'}`}>
                      <Upload className="h-6 w-6 text-corporate-blueLight mb-2" />
                      <span className="text-sm text-slate-400 font-medium">Subir OC (PDF/Img)</span>
                      <input type="file" className="hidden" onChange={(e) => handleFileUpload(order.id, e)} disabled={order.noDocumentation} accept=".pdf,image/*" />
                    </label>
                  </div>
                )}

                {!order.fileName && (
                  <label className="flex items-center gap-2 cursor-pointer mt-3 group relative select-none">
                    <input type="checkbox" checked={order.noDocumentation} onChange={() => handleNoDocToggle(order.id, order.noDocumentation)} className="rounded border-dark-border accent-corporate-orange bg-slate-900 cursor-pointer" />
                    <span className="text-sm text-slate-400 group-hover:text-white transition-colors">El cliente no emite Orden de Compra (PYME)</span>
                  </label>
                )}
              </div>

              {/* Columna Derecha: Acciones */}
              <div className="flex flex-col justify-between">
                <div className="space-y-2">
                   <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Siguientes Pasos</h4>
                   <p className="text-xs text-slate-400">
                     Una vez recibida la OC o marcada como "Sin documentación", puedes proceder a emitir la Nota de Venta.
                   </p>
                </div>
                
                <div className="mt-4 flex justify-end">
                  {order.salesNote ? (
                    <div className="text-sm bg-green-500/10 text-green-400 px-4 py-2 rounded-lg flex items-center gap-2 border border-green-500/20 font-bold">
                      <CheckCircle className="h-4 w-4" />
                      Nota de Venta {order.salesNote.folio} generada
                    </div>
                  ) : (
                    <button 
                      onClick={() => generateSalesNote(order.id, order.quoteProjectId)}
                      disabled={order.status === "pendiente"}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold transition-all ${
                        order.status === "pendiente" 
                          ? "bg-slate-800 text-slate-500 border border-dark-border cursor-not-allowed" 
                          : "bg-corporate-blue text-white hover:bg-corporate-blueDark shadow-[0_0_15px_rgba(0,77,230,0.3)]"
                      }`}
                    >
                      <FilePlus className="h-4 w-4" />
                      Generar Nota de Venta
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
