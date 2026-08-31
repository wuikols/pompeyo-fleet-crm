"use client";

import React, { useState, useEffect } from "react";
import { X, Calculator, Save, Trash2 } from "lucide-react";

export interface FnIConfig {
  financiera: string;
  tipoCredito: string;
  pie: number;
  plazo: number;
  tasaInteres: number;
  valorCuota: number;
  fechaPrimerPago?: string;
  incluyeSeguro?: boolean;
  segurosAsociados?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: FnIConfig | null) => void;
  initialData?: FnIConfig | null;
  montoVehiculoNeto: number;
  montoVehiculoBruto: number;
}

const FINANCIERAS = ["Santander Consumer", "Forum", "Tanner", "Autofin", "Mundo Crédito", "Eurocapital", "Otro"];
const TIPOS_CREDITO = ["Convencional", "Compra Inteligente", "Crédito Directo", "Otro"];

export default function VehicleFnIModal({ isOpen, onClose, onSave, initialData, montoVehiculoBruto }: Props) {
  const [formData, setFormData] = useState<FnIConfig>({
    financiera: "Santander Consumer",
    tipoCredito: "Convencional",
    pie: 0,
    plazo: 36,
    tasaInteres: 1.5,
    valorCuota: 0,
    fechaPrimerPago: "",
    incluyeSeguro: false,
    segurosAsociados: "",
  });
  const [tasaInteresStr, setTasaInteresStr] = useState("1.5");

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData(initialData);
        setTasaInteresStr(String(initialData.tasaInteres));
      } else {
        setFormData({
          financiera: "Santander Consumer",
          tipoCredito: "Convencional",
          pie: Math.round(montoVehiculoBruto * 0.2), // 20% pie sugerido
          plazo: 36,
          tasaInteres: 1.5,
          valorCuota: 0,
          fechaPrimerPago: "",
          incluyeSeguro: false,
          segurosAsociados: "",
        });
        setTasaInteresStr("1.5");
      }
    }
  }, [isOpen, initialData, montoVehiculoBruto]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  const handleClear = () => {
    onSave(null);
    onClose();
  };

  const parseNum = (val: string) => parseFloat(val.replace(/[^\d.-]/g, "")) || 0;
  const parseMonto = (val: string) => parseInt(val.replace(/\D/g, ""), 10) || 0;
  const formatMonto = (val: number) => new Intl.NumberFormat("es-CL").format(val);

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg rounded-2xl flex flex-col shadow-2xl overflow-hidden relative"
        style={{ background: "var(--card-bg)", color: "var(--card-text)", border: "1px solid var(--card-border)" }}
      >
        <div className="px-6 py-4 border-b flex items-center justify-between shrink-0" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg border border-blue-500/20">
              <Calculator className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Simulación F&I</h2>
              <p className="text-xs opacity-60">Configura el crédito para este vehículo</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/5 opacity-60 hover:opacity-100 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <form id="fni-form" onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Financiera</label>
                <select
                  value={formData.financiera}
                  onChange={e => setFormData({ ...formData, financiera: e.target.value })}
                  className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--card-border)" }}
                >
                  {FINANCIERAS.map(f => <option key={f} value={f} className="text-black">{f}</option>)}
                </select>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Tipo de Crédito</label>
                <select
                  value={formData.tipoCredito}
                  onChange={e => setFormData({ ...formData, tipoCredito: e.target.value })}
                  className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--card-border)" }}
                >
                  {TIPOS_CREDITO.map(t => <option key={t} value={t} className="text-black">{t}</option>)}
                </select>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Pie ($ y %)</label>
                <div className="flex gap-4">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50 text-sm">$</span>
                    <input
                      type="text"
                      value={formatMonto(formData.pie)}
                      onChange={e => {
                        const val = parseMonto(e.target.value);
                        setFormData({ ...formData, pie: val });
                      }}
                      className="w-full bg-transparent border rounded-lg pl-7 pr-3 py-2 text-sm outline-none"
                      style={{ borderColor: "var(--card-border)" }}
                      title="Monto del pie"
                    />
                  </div>
                  <div className="relative w-32">
                    <input
                      type="text"
                      value={montoVehiculoBruto > 0 ? ((formData.pie / montoVehiculoBruto) * 100).toFixed(1).replace(/\.0$/, '') : "0"}
                      onChange={e => {
                        const pct = parseNum(e.target.value);
                        const val = Math.round(montoVehiculoBruto * (pct / 100));
                        setFormData({ ...formData, pie: val });
                      }}
                      className="w-full bg-transparent border rounded-lg pr-7 pl-3 py-2 text-sm outline-none text-right"
                      style={{ borderColor: "var(--card-border)" }}
                      title="Porcentaje del pie"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 text-sm">%</span>
                  </div>
                </div>
                <div className="text-[10px] mt-1 opacity-50 text-right">
                  Monto a financiar: ${formatMonto(Math.max(0, montoVehiculoBruto - formData.pie))}
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Plazo (meses)</label>
                <input
                  type="number"
                  value={formData.plazo}
                  onChange={e => setFormData({ ...formData, plazo: parseInt(e.target.value) || 0 })}
                  className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--card-border)" }}
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Tasa Interés (%)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={tasaInteresStr}
                  onChange={e => {
                    const raw = e.target.value.replace(/[^\d.]/g, "");
                    const sanitized = raw.replace(/(\..*)\./g, "$1");
                    setTasaInteresStr(sanitized);
                    setFormData({ ...formData, tasaInteres: parseFloat(sanitized) || 0 });
                  }}
                  onBlur={() => setTasaInteresStr(String(formData.tasaInteres))}
                  className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--card-border)" }}
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 text-corporate-orange">Valor Cuota ($)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-corporate-orange text-sm">$</span>
                  <input
                    type="text"
                    value={formatMonto(formData.valorCuota)}
                    onChange={e => setFormData({ ...formData, valorCuota: parseMonto(e.target.value) })}
                    className="w-full bg-transparent border border-corporate-orange/50 focus:border-corporate-orange text-white rounded-lg pl-7 pr-3 py-2 text-sm outline-none font-bold transition-colors"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider mb-1 opacity-70">Fecha Primer Pago</label>
                <input
                  type="date"
                  min="1950-01-01"
                  max="2100-12-31"
                  value={formData.fechaPrimerPago || ""}
                  onChange={e => setFormData({ ...formData, fechaPrimerPago: e.target.value })}
                  className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--card-border)" }}
                />
              </div>

              <div className="col-span-2">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer mb-1">
                  <input
                    type="checkbox"
                    checked={!!formData.incluyeSeguro}
                    onChange={e => setFormData({ ...formData, incluyeSeguro: e.target.checked })}
                    className="rounded border-dark-border bg-dark-bg text-corporate-blue focus:ring-corporate-blue"
                  />
                  Incluye Seguros
                </label>
                {formData.incluyeSeguro && (
                  <input
                    type="text"
                    value={formData.segurosAsociados || ""}
                    onChange={e => setFormData({ ...formData, segurosAsociados: e.target.value })}
                    className="w-full bg-transparent border rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ borderColor: "var(--card-border)" }}
                    placeholder="Detalle de seguros (Desgravamen, Cesantía, Vehículo, etc.)"
                  />
                )}
              </div>
            </div>
          </form>
        </div>

        <div className="px-6 py-4 border-t flex justify-between gap-3 items-center" style={{ borderColor: "var(--card-border)", background: "var(--table-header-bg)" }}>
          {initialData ? (
            <button type="button" onClick={handleClear} className="px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/10 rounded-lg transition-colors flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5" /> Quitar Simulación
            </button>
          ) : <div />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold opacity-70 hover:opacity-100 transition-opacity">
              Cancelar
            </button>
            <button type="submit" form="fni-form" className="px-5 py-2 text-sm font-bold bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-xl shadow-lg transition-colors flex items-center gap-2">
              <Save className="w-4 h-4" /> Guardar Simulación
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
