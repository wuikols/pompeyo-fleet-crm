"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, ChevronDown, Check, X } from "lucide-react";
import siiCodesData from "@/lib/sii_codes.json";

interface SiiCode {
  code: string;
  name: string;
}

interface SiiActivitySelectorProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
}

export default function SiiActivitySelector({
  value,
  onChange,
  required = false,
  placeholder = "Buscar giro del SII...",
  className = "",
}: SiiActivitySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Clic fuera del componente para cerrar el menú desplegable
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Resetear el buscador cuando se abre o cierra
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
    }
  }, [isOpen]);

  // Función para normalizar texto (elimina acentos, diacríticos y pasa a minúsculas)
  const normalizeText = (text: string) => {
    return text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  };

  // Filtrar los códigos SII según el término de búsqueda
  const filteredCodes = React.useMemo(() => {
    const term = normalizeText(searchTerm);
    if (!term) return (siiCodesData as SiiCode[]).slice(0, 50);

    const filtered = (siiCodesData as SiiCode[]).filter(
      (item) =>
        normalizeText(item.code).includes(term) ||
        normalizeText(item.name).includes(term)
    );

    return filtered.slice(0, 50); // Limitar a 50 resultados para óptimo rendimiento
  }, [searchTerm]);

  const handleSelect = (item: SiiCode) => {
    onChange(`${item.code} - ${item.name}`);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  // Comprobar si el valor actual coincide con alguna actividad para mostrar un check
  const isSelected = (item: SiiCode) => {
    return value.startsWith(item.code);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Botón / Input de disparo */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg px-4 py-2.5 text-left text-[var(--input-text)] focus-within:ring-2 focus-within:ring-corporate-blue focus-within:border-transparent transition-all flex items-center justify-between cursor-pointer group"
      >
        <span
          className={`text-sm select-none break-words ${
            value ? "text-[var(--input-text)]" : "text-[var(--muted-text)]"
          }`}
        >
          {value || placeholder}
        </span>
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {value && (
            <button
              type="button"
              onClick={handleClear}
              className="text-[var(--muted-text)] hover:text-[var(--input-text)] p-0.5 rounded-full hover:bg-[var(--dropdown-hover-bg)] transition-colors"
              title="Limpiar selección"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className="w-4 h-4 text-[var(--muted-text)] group-hover:text-[var(--input-text)] transition-colors" />
        </div>
      </div>

      {/* Selector invisible para soportar el atributo "required" en formularios HTML nativos */}
      {required && (
        <input
          type="text"
          value={value}
          onChange={() => {}}
          required
          className="absolute inset-x-0 bottom-0 w-full h-0 opacity-0 pointer-events-none"
          tabIndex={-1}
        />
      )}

      {/* Menú Desplegable Popover */}
      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-full bg-[var(--dropdown-bg)] border border-[var(--card-border)] rounded-lg shadow-xl z-[999] backdrop-blur-md flex flex-col max-h-[320px] overflow-hidden animate-in fade-in slide-in-from-top-1 duration-100">
          {/* Input de Búsqueda */}
          <div className="p-2 border-b border-[var(--card-border)] shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-[var(--muted-text)]" />
              <input
                type="text"
                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md pl-9 pr-8 py-2 text-sm text-[var(--input-text)] focus:outline-none focus:ring-1 focus:ring-corporate-blue focus:border-transparent placeholder:text-[var(--muted-text)]"
                placeholder="Buscar por código o rubro..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoFocus
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-2.5 text-[var(--muted-text)] hover:text-[var(--input-text)] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Lista de Resultados */}
          <div className="overflow-y-auto flex-1 custom-scrollbar">
            {filteredCodes.length === 0 ? (
              <div className="p-4 text-center text-sm text-[var(--muted-text)]">
                No se encontraron actividades del SII.
              </div>
            ) : (
              <div className="p-1.5 space-y-0.5">
                {filteredCodes.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className={`w-full text-left rounded px-3 py-2 text-xs transition-all flex items-start justify-between gap-3 ${
                      isSelected(item)
                        ? "bg-corporate-blue/20 text-[var(--heading-text)] font-semibold"
                        : "text-[var(--card-text)] hover:bg-[var(--dropdown-hover-bg)] hover:text-[var(--heading-text)]"
                    }`}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-corporate-blue font-mono font-semibold shrink-0">
                        {item.code}
                      </span>
                      <span className="uppercase text-left">{item.name}</span>
                    </div>
                    {isSelected(item) && (
                      <Check className="w-3.5 h-3.5 text-corporate-blue shrink-0 mt-0.5 animate-in zoom-in-50 duration-100" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          
          {/* Footer Informativo */}
          <div className="px-3 py-1.5 bg-[var(--input-bg)] border-t border-[var(--card-border)] text-[10px] text-[var(--muted-text)] shrink-0 text-right select-none">
            {filteredCodes.length} de {siiCodesData.length} giros del SII
          </div>
        </div>
      )}
    </div>
  );
}
