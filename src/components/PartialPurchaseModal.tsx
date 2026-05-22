"use client";

import { useState, useEffect, useMemo } from "react";
import { X, ShoppingBag, Calculator, Car, Wrench, Check, AlertCircle } from "lucide-react";

interface PartialPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  quoteId: string;
  onSuccess: () => void;
}

export default function PartialPurchaseModal({ isOpen, onClose, quoteId, onSuccess }: PartialPurchaseModalProps) {
  const [loading, setLoading] = useState(true);
  const [originalQuote, setOriginalQuote] = useState<any>(null);
  const [newQuoteName, setNewQuoteName] = useState("");
  
  // Selection and quantity states
  const [selectedVehicles, setSelectedVehicles] = useState<Record<string, boolean>>({});
  const [vehicleQuantities, setVehicleQuantities] = useState<Record<string, number>>({});
  
  const [selectedAccessories, setSelectedAccessories] = useState<Record<string, boolean>>({});
  const [accessoryQuantities, setAccessoryQuantities] = useState<Record<string, number>>({});

  const [saving, setSaving] = useState(false);

  // Fetch full quote data
  useEffect(() => {
    if (isOpen && quoteId) {
      setLoading(true);
      fetch(`/api/quote-projects/${quoteId}`)
        .then((res) => {
          if (!res.ok) throw new Error("Error loading quote");
          return res.json();
        })
        .then((data) => {
          setOriginalQuote(data);
          setNewQuoteName(`Compra Real - ${data.name}`);
          
          let parsedData: any = {};
          try {
            parsedData = JSON.parse(data.projectData || "{}");
          } catch {
            parsedData = {};
          }

          // Initialize vehicles
          const vList = parsedData.vehicles || [];
          const initialSelVehicles: Record<string, boolean> = {};
          const initialQtyVehicles: Record<string, number> = {};
          vList.forEach((v: any) => {
            initialSelVehicles[v.id] = true;
            initialQtyVehicles[v.id] = v.cantidad || 1;
          });
          setSelectedVehicles(initialSelVehicles);
          setVehicleQuantities(initialQtyVehicles);

          // Initialize accessories
          const aList = parsedData.accessories || [];
          const initialSelAcc: Record<string, boolean> = {};
          const initialQtyAcc: Record<string, number> = {};
          aList.forEach((a: any) => {
            initialSelAcc[a.id] = true;
            initialQtyAcc[a.id] = a.cantidad || 1;
          });
          setSelectedAccessories(initialSelAcc);
          setAccessoryQuantities(initialQtyAcc);

          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          alert("No se pudo cargar la cotización original.");
          onClose();
        });
    }
  }, [isOpen, quoteId, onClose]);

  // Escape key navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Extract parsed original data
  const originalParsedData = useMemo(() => {
    if (!originalQuote) return null;
    try {
      return JSON.parse(originalQuote.projectData || "{}");
    } catch {
      return {};
    }
  }, [originalQuote]);

  // Recalculations
  const calculations = useMemo(() => {
    if (!originalQuote || !originalParsedData) {
      return {
        vehicles: [],
        accessories: [],
        totalNeto: 0,
        totalImpuesto: 0,
        totalBruto: 0,
        vehicleCount: 0,
      };
    }

    const conditions = originalParsedData.conditions || {};
    const bono = conditions.bonoFinanciamiento || 0;

    // Calculate selected vehicles
    const calculatedVehicles = (originalParsedData.vehicles || [])
      .filter((v: any) => selectedVehicles[v.id])
      .map((v: any) => {
        const qty = vehicleQuantities[v.id] || 0;
        const lista = v.precioLista || 0;
        const descuentoDealer$ = Math.round(lista * (v.descuentoDealerPct || 0) / 100);
        const descuentoMarca$ = Math.round(lista * (v.descuentoMarcaPct || 0) / 100);
        const descuentoTotal$ = descuentoDealer$ + descuentoMarca$;
        const precioFinalBruto = lista - descuentoTotal$ - bono;
        const valorUniNeto = Math.round(precioFinalBruto / 1.19);
        const totalLineaBruto = precioFinalBruto * qty;
        const totalLineaNeto = valorUniNeto * qty;

        return {
          ...v,
          cantidad: qty,
          descuentoDealer$,
          descuentoMarca$,
          descuentoTotal$,
          bonoFinanciamiento: bono,
          precioFinalBruto,
          valorUniNeto,
          totalLineaBruto,
          totalLineaNeto,
        };
      });

    // Calculate selected accessories
    const calculatedAccessories = (originalParsedData.accessories || [])
      .filter((a: any) => selectedAccessories[a.id])
      .map((a: any) => {
        const qty = accessoryQuantities[a.id] || 0;
        const bruto = (a.precioUnitarioBruto || 0) * qty;
        const neto = Math.round(bruto / 1.19);
        const precioUniNeto = Math.round((a.precioUnitarioBruto || 0) / 1.19);

        return {
          ...a,
          cantidad: qty,
          totalBruto: bruto,
          totalNeto: neto,
          precioUniNeto,
        };
      });

    // Grand totals
    const vehiclesBruto = calculatedVehicles.reduce((acc: number, v: any) => acc + v.totalLineaBruto, 0);
    const accesoriosBruto = calculatedAccessories.reduce((acc: number, a: any) => acc + a.totalBruto, 0);
    const totalBruto = vehiclesBruto + accesoriosBruto;
    const totalNeto = Math.round(totalBruto / 1.19);
    const totalImpuesto = totalBruto - totalNeto;
    const vehicleCount = calculatedVehicles.reduce((acc: number, v: any) => acc + v.cantidad, 0);

    return {
      vehicles: calculatedVehicles,
      accessories: calculatedAccessories,
      totalNeto,
      totalImpuesto,
      totalBruto,
      vehicleCount,
    };
  }, [originalQuote, originalParsedData, selectedVehicles, vehicleQuantities, selectedAccessories, accessoryQuantities]);

  if (!isOpen) return null;

  const formatMoney = (value: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(value);

  const handleToggleVehicle = (id: string) => {
    setSelectedVehicles((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQtyVehicleChange = (id: string, qty: number, max: number) => {
    const safeQty = Math.max(1, Math.min(qty, max));
    setVehicleQuantities((prev) => ({ ...prev, [id]: safeQty }));
  };

  const handleToggleAccessory = (id: string) => {
    setSelectedAccessories((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQtyAccessoryChange = (id: string, qty: number, max: number) => {
    const safeQty = Math.max(1, Math.min(qty, max));
    setAccessoryQuantities((prev) => ({ ...prev, [id]: safeQty }));
  };

  const handleGeneratePurchase = async () => {
    if (!newQuoteName.trim()) {
      alert("Por favor ingrese un nombre para la nueva cotización.");
      return;
    }

    if (calculations.vehicles.length === 0 && calculations.accessories.length === 0) {
      alert("Debe seleccionar al menos un vehículo o accesorio para generar la compra.");
      return;
    }

    setSaving(true);
    try {
      const now = new Date();
      const currentFormattedDate = now.toLocaleDateString("es-CL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).replace(/\//g, "-");

      const originalConditions = originalParsedData?.conditions || {};

      // 1. Create the new partial quote (Borrador)
      const createResponse = await fetch("/api/quote-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: originalQuote.clientId,
          name: newQuoteName.trim(),
          amount: calculations.totalBruto,
          vehicleCount: calculations.vehicleCount,
          status: "borrador",
          statusLabel: "Borrador",
          date: currentFormattedDate,
          dateISO: now.toISOString(),
          projectData: {
            name: newQuoteName.trim(),
            status: "borrador",
            statusLabel: "Borrador",
            date: currentFormattedDate,
            dateISO: now.toISOString(),
            vehicleCount: calculations.vehicleCount,
            amount: calculations.totalBruto,
            vehicles: calculations.vehicles,
            accessories: calculations.accessories,
            conditions: originalConditions,
          },
        }),
      });

      if (!createResponse.ok) {
        throw new Error("Failed to create new partial quote");
      }

      // 2. Lock the original quote
      const updatedOriginalProjectData = {
        ...originalParsedData,
        isBlocked: true,
      };

      const updateResponse = await fetch(`/api/quote-projects/${originalQuote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectData: updatedOriginalProjectData,
        }),
      });

      if (!updateResponse.ok) {
        throw new Error("Failed to block original quote");
      }

      alert("Cotización de compra real generada exitosamente. La cotización original ha sido bloqueada.");
      onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
      alert("Ocurrió un error al procesar la cotización de compra.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-955/80 backdrop-blur-md animate-in fade-in duration-300"
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div
        className="rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 h-[90vh]"
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
      >
        {/* Header */}
        <div
          className="p-6 flex items-center justify-between shrink-0"
          style={{ background: 'var(--table-row-hover)', borderBottom: '1px solid var(--card-border)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-corporate-orange/15 rounded-lg flex items-center justify-center border border-corporate-orange/20">
              <ShoppingBag className="w-5 h-5 text-corporate-orange" />
            </div>
            <div>
              <h2 className="text-xl font-semibold" style={{ color: 'var(--heading-text)' }}>Generar Compra Real (Parcial)</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted-text)' }}>
                Seleccione las unidades y accesorios que avanzarán en la compra. Se creará una nueva cotización y se bloqueará la original ({originalQuote?.folio}).
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="relative p-2 rounded-xl transition-all duration-300 group shadow-md shrink-0 cursor-pointer disabled:opacity-50"
            style={{ color: 'var(--muted-text)', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--heading-text)';
              e.currentTarget.style.background = 'var(--table-row-hover)';
              e.currentTarget.style.borderColor = 'rgba(255,92,0,0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--muted-text)';
              e.currentTarget.style.background = 'var(--card-bg)';
              e.currentTarget.style.borderColor = 'var(--card-border)';
            }}
            title="Cerrar"
          >
            <X className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-110" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <div className="w-8 h-8 border-4 border-corporate-blue border-t-transparent rounded-full animate-spin mb-4" />
              Cargando cotización original...
            </div>
          ) : (
            <>
              {/* Project Name Field */}
              <div className="p-4 rounded-xl" style={{ background: 'var(--table-row-hover)', border: '1px solid var(--card-border)' }}>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--muted-text)' }}>
                  Nombre de la Cotización de Compra Real
                </label>
                <input
                  type="text"
                  value={newQuoteName}
                  onChange={(e) => setNewQuoteName(e.target.value)}
                  placeholder="Ej: Compra Real - Proyecto X..."
                  className="w-full rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-corporate-blue focus:border-transparent transition-all text-sm"
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--input-text)' }}
                  disabled={saving}
                  required
                />
              </div>

              {/* Warning Banner */}
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-400">
                  <p className="font-semibold">Importante:</p>
                  <p className="mt-0.5 leading-relaxed">
                    Al confirmar la compra real, la cotización original ({originalQuote?.folio}) se bloqueará para modificaciones futuras de vehículos, cantidades o precios. Si posteriormente requiere modificar la cotización inicial, deberá marcarla como <strong>Rechazada</strong> y crear una nueva desde cero.
                  </p>
                </div>
              </div>

              {/* Vehicles Selection Section */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Car className="w-4 h-4 text-corporate-orange" />
                  Vehículos
                </h3>
                {(!originalParsedData.vehicles || originalParsedData.vehicles.length === 0) ? (
                  <p className="text-xs text-slate-500 italic">No hay vehículos en la cotización original.</p>
                ) : (
                  <div className="space-y-3">
                    {originalParsedData.vehicles.map((v: any) => {
                      const isSelected = !!selectedVehicles[v.id];
                      const qty = vehicleQuantities[v.id] || 1;
                      const maxQty = v.cantidad || 1;
                      
                      return (
                        <div
                          key={v.id}
                          className={`p-4 border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                            isSelected 
                              ? "bg-corporate-blue/5 border-corporate-blue/30" 
                              : "bg-slate-900/20 border-dark-border opacity-60"
                          }`}
                        >
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleVehicle(v.id)}
                              disabled={saving}
                              className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                isSelected 
                                  ? "bg-corporate-blue border-corporate-blue text-white" 
                                  : "border-dark-border hover:border-slate-500"
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <h4 className="font-semibold text-white text-sm truncate">
                                {v.marca} {v.modelo}
                              </h4>
                              <p className="text-xs text-slate-400 mt-0.5 truncate">
                                {v.version} • {v.anio} • {v.color || "Color no especificado"}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">
                                Precio original: {formatMoney(v.precioFinalBruto || v.precioLista)} c/u
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400">Cantidad:</span>
                              <div className="flex items-center border border-dark-border rounded-lg bg-slate-900/50 overflow-hidden h-8">
                                <button
                                  type="button"
                                  onClick={() => handleQtyVehicleChange(v.id, qty - 1, maxQty)}
                                  disabled={!isSelected || qty <= 1 || saving}
                                  className="px-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors h-full flex items-center disabled:opacity-30 disabled:hover:bg-transparent"
                                >
                                  -
                                </button>
                                <span className="px-3 text-sm text-white font-medium min-w-[2.5rem] text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQtyVehicleChange(v.id, qty + 1, maxQty)}
                                  disabled={!isSelected || qty >= maxQty || saving}
                                  className="px-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors h-full flex items-center disabled:opacity-30 disabled:hover:bg-transparent"
                                >
                                  +
                                </button>
                              </div>
                              <span className="text-xs text-slate-500 font-medium">/ {maxQty}</span>
                            </div>

                            <div className="text-right min-w-[6.5rem]">
                              <p className="text-xs text-slate-500">Total Bruto</p>
                              <p className="text-sm font-bold text-white">
                                {formatMoney((v.precioFinalBruto || v.precioLista || 0) * (isSelected ? qty : 0))}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Accessories Selection Section */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-corporate-orange" />
                  Accesorios y Adicionales
                </h3>
                {(!originalParsedData.accessories || originalParsedData.accessories.length === 0) ? (
                  <p className="text-xs text-slate-500 italic">No hay accesorios en la cotización original.</p>
                ) : (
                  <div className="space-y-3">
                    {originalParsedData.accessories.map((a: any) => {
                      const isSelected = !!selectedAccessories[a.id];
                      const qty = accessoryQuantities[a.id] || 1;
                      const maxQty = a.cantidad || 1;

                      return (
                        <div
                          key={a.id}
                          className={`p-4 border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                            isSelected 
                              ? "bg-corporate-blue/5 border-corporate-blue/30" 
                              : "bg-slate-900/20 border-dark-border opacity-60"
                          }`}
                        >
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleAccessory(a.id)}
                              disabled={saving}
                              className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                isSelected 
                                  ? "bg-corporate-blue border-corporate-blue text-white" 
                                  : "border-dark-border hover:border-slate-500"
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <h4 className="font-semibold text-white text-sm truncate">
                                {a.descripcion}
                              </h4>
                              <p className="text-xs text-slate-500 mt-1">
                                Precio original: {formatMoney(a.precioUnitarioBruto)} c/u
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400">Cantidad:</span>
                              <div className="flex items-center border border-dark-border rounded-lg bg-slate-900/50 overflow-hidden h-8">
                                <button
                                  type="button"
                                  onClick={() => handleQtyAccessoryChange(a.id, qty - 1, maxQty)}
                                  disabled={!isSelected || qty <= 1 || saving}
                                  className="px-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors h-full flex items-center disabled:opacity-30 disabled:hover:bg-transparent"
                                >
                                  -
                                </button>
                                <span className="px-3 text-sm text-white font-medium min-w-[2.5rem] text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQtyAccessoryChange(a.id, qty + 1, maxQty)}
                                  disabled={!isSelected || qty >= maxQty || saving}
                                  className="px-2.5 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors h-full flex items-center disabled:opacity-30 disabled:hover:bg-transparent"
                                >
                                  +
                                </button>
                              </div>
                              <span className="text-xs text-slate-500 font-medium">/ {maxQty}</span>
                            </div>

                            <div className="text-right min-w-[6.5rem]">
                              <p className="text-xs text-slate-500">Total Bruto</p>
                              <p className="text-sm font-bold text-white">
                                {formatMoney((a.precioUnitarioBruto || 0) * (isSelected ? qty : 0))}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Summary & Buttons */}
        <div
          className="p-6 flex flex-col md:flex-row items-center justify-between gap-6 shrink-0"
          style={{ background: 'var(--table-row-hover)', borderTop: '1px solid var(--card-border)' }}
        >
          {/* Real-time Recalculated Summary */}
          <div className="flex items-center gap-6 self-start md:self-auto">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-corporate-blueLight" />
              <div className="text-xs">
                <p className="font-medium" style={{ color: 'var(--muted-text)' }}>Unidades Seleccionadas</p>
                <p className="font-semibold text-base mt-0.5" style={{ color: 'var(--heading-text)' }}>
                  {calculations.vehicleCount} vehículo{calculations.vehicleCount !== 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <div className="h-8 w-px" style={{ background: 'var(--card-border)' }} />
            <div className="text-xs">
              <p className="font-medium" style={{ color: 'var(--muted-text)' }}>Total Neto</p>
              <p className="font-semibold mt-0.5" style={{ color: 'var(--heading-text)' }}>{formatMoney(calculations.totalNeto)}</p>
            </div>
            <div className="h-8 w-px" style={{ background: 'var(--card-border)' }} />
            <div className="text-xs">
              <p className="font-medium" style={{ color: 'var(--muted-text)' }}>Total Final Bruto</p>
              <p className="font-semibold text-lg mt-0.5 text-corporate-blue">{formatMoney(calculations.totalBruto)}</p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 md:flex-none px-5 py-2.5 rounded-lg font-medium transition-all text-sm cursor-pointer disabled:opacity-50"
              style={{ background: 'var(--card-bg)', color: 'var(--muted-text)', border: '1px solid var(--card-border)' }}
              onMouseEnter={(e) => {
                if (saving) return;
                e.currentTarget.style.color = 'var(--heading-text)';
                e.currentTarget.style.background = 'var(--table-row-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--muted-text)';
                e.currentTarget.style.background = 'var(--card-bg)';
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleGeneratePurchase}
              disabled={saving || loading || (calculations.vehicles.length === 0 && calculations.accessories.length === 0)}
              className="flex-1 md:flex-none px-6 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-bold transition-all flex items-center justify-center gap-2 text-sm cursor-pointer shadow-[0_0_15px_rgba(0,77,230,0.4)] disabled:opacity-40"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Procesando...
                </>
              ) : (
                <>
                  Generar Cotización Real
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
