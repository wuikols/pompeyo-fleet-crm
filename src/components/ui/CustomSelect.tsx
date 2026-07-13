import React, { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";

type Option = {
  value: string;
  label: string;
};

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: Option[];
  placeholder?: string;
  className?: string;
}

export default function CustomSelect({ value, onChange, options, placeholder = "Seleccionar", className = "" }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between px-3 py-1.5 text-[13px] font-medium rounded-xl bg-glass-gradient shadow-sm border border-[var(--card-border)] hover:border-corporate-blue/50 cursor-pointer transition-all duration-300"
        style={{ color: "var(--heading-text)" }}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown className={`w-4 h-4 ml-2 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
      </div>

      {isOpen && (
        <div 
          className="absolute z-50 w-full mt-2 rounded-xl border border-[var(--card-border)] shadow-glass backdrop-blur-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
          style={{ background: "var(--card-bg)" }}
        >
          <ul className="max-h-60 overflow-y-auto py-1 custom-scrollbar">
            {options.map((opt) => (
              <li
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`px-3 py-2 text-[13px] cursor-pointer transition-colors ${
                  value === opt.value
                    ? "bg-corporate-blue/20 text-corporate-blue font-semibold"
                    : "hover:bg-slate-500/10 text-slate-300"
                }`}
                style={{ color: value === opt.value ? "" : "var(--heading-text)" }}
              >
                {opt.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
