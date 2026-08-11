"use client";

import React, { useState, useEffect, useRef } from "react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, setHours, setMinutes } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, Check } from "lucide-react";

interface PremiumDateTimePickerProps {
  value: string; // ISO string format
  onChange: (date: string) => void;
  placeholder?: string;
}

export default function PremiumDateTimePicker({ value, onChange, placeholder = "Seleccionar fecha y hora..." }: PremiumDateTimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parsed current value
  const parsedDate = value ? new Date(value) : new Date();
  const [currentMonth, setCurrentMonth] = useState(startOfMonth(parsedDate));
  
  // Local time state
  const [hour, setHour] = useState(value ? String(parsedDate.getHours()).padStart(2, "0") : "09");
  const [minute, setMinute] = useState(value ? String(parsedDate.getMinutes()).padStart(2, "0") : "00");

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleDayClick = (day: Date) => {
    let newDate = new Date(day);
    newDate = setHours(newDate, parseInt(hour, 10));
    newDate = setMinutes(newDate, parseInt(minute, 10));
    // To local string without losing timezone shift easily:
    const offset = newDate.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(newDate.getTime() - offset)).toISOString().slice(0, 16);
    onChange(localISOTime);
  };

  const applyTime = (h: string, m: string) => {
    let newDate = value ? new Date(value) : new Date();
    newDate = setHours(newDate, parseInt(h, 10));
    newDate = setMinutes(newDate, parseInt(m, 10));
    const offset = newDate.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(newDate.getTime() - offset)).toISOString().slice(0, 16);
    onChange(localISOTime);
  };

  const handleHourChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setHour(e.target.value);
    applyTime(e.target.value, minute);
  };

  const handleMinuteChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setMinute(e.target.value);
    applyTime(hour, e.target.value);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  
  // To make a perfect grid, we find the first day of the week
  const startDayOfWeek = monthStart.getDay() === 0 ? 6 : monthStart.getDay() - 1; // Mon = 0
  const prevMonthEnd = endOfMonth(subMonths(currentMonth, 1));
  
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  
  const renderGrid = () => {
    const cells = [];
    // Previous month padding
    for (let i = 0; i < startDayOfWeek; i++) {
      const d = new Date(prevMonthEnd);
      d.setDate(prevMonthEnd.getDate() - (startDayOfWeek - 1 - i));
      cells.push(
        <div key={`prev-${i}`} className="h-8 flex items-center justify-center text-xs text-slate-500/50">
          {d.getDate()}
        </div>
      );
    }
    
    // Current month days
    daysInMonth.forEach(day => {
      const isSelected = value && isSameDay(day, new Date(value));
      const isToday = isSameDay(day, new Date());
      cells.push(
        <button
          key={day.toISOString()}
          onClick={(e) => { e.preventDefault(); handleDayClick(day); }}
          className={`h-8 w-8 mx-auto rounded-full flex items-center justify-center text-xs font-medium transition-all cursor-pointer ${
            isSelected 
              ? "bg-corporate-blue text-white shadow-md shadow-corporate-blue/30 scale-110" 
              : isToday 
                ? "bg-slate-700 text-white border border-corporate-blue/50 font-bold" 
                : "text-slate-300 hover:bg-dark-border hover:text-white"
          }`}
        >
          {day.getDate()}
        </button>
      );
    });
    
    return cells;
  };

  // Format display value
  let displayValue = placeholder;
  if (value) {
    const d = new Date(value);
    displayValue = format(d, "d 'de' MMMM, yyyy — HH:mm", { locale: es });
  }

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-dark-bg/60 border border-dark-border rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 flex items-center justify-between outline-none focus:ring-2 focus:ring-corporate-blue/50 transition-all shadow-inner hover:bg-dark-surface/60 cursor-pointer"
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <CalendarIcon className="w-4 h-4 text-corporate-blue shrink-0" />
          <span className="truncate">{displayValue}</span>
        </div>
        <Clock className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-[280px] bg-dark-surface border border-dark-border rounded-2xl shadow-2xl z-[100] animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
          <div className="p-4 bg-dark-bg/40 border-b border-dark-border flex items-center justify-between">
            <button 
              type="button"
              onClick={(e) => { e.preventDefault(); setCurrentMonth(subMonths(currentMonth, 1)); }}
              className="p-1.5 hover:bg-dark-border rounded-lg transition-colors text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-slate-100 capitalize">
              {format(currentMonth, "MMMM yyyy", { locale: es })}
            </span>
            <button 
              type="button"
              onClick={(e) => { e.preventDefault(); setCurrentMonth(addMonths(currentMonth, 1)); }}
              className="p-1.5 hover:bg-dark-border rounded-lg transition-colors text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4">
            <div className="grid grid-cols-7 mb-2">
              {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(d => (
                <div key={d} className="text-center text-[10px] font-bold text-slate-400 uppercase">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {renderGrid()}
            </div>
          </div>

          <div className="p-4 bg-dark-bg/40 border-t border-dark-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-300">
              <Clock className="w-4 h-4 text-corporate-blue" />
              Hora:
            </div>
            <div className="flex items-center gap-1">
              <select 
                value={hour} 
                onChange={handleHourChange}
                className="bg-dark-bg border border-dark-border rounded-lg px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-corporate-blue text-slate-200 cursor-pointer"
              >
                {Array.from({length: 24}).map((_, i) => (
                  <option key={i} value={String(i).padStart(2, "0")}>{String(i).padStart(2, "0")}</option>
                ))}
              </select>
              <span className="text-slate-400 font-bold">:</span>
              <select 
                value={minute} 
                onChange={handleMinuteChange}
                className="bg-dark-bg border border-dark-border rounded-lg px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-corporate-blue text-slate-200 cursor-pointer"
              >
                {Array.from({length: 60}).map((_, i) => {
                  if (i % 5 !== 0) return null;
                  return <option key={i} value={String(i).padStart(2, "0")}>{String(i).padStart(2, "0")}</option>;
                })}
              </select>
            </div>
          </div>
          
          <div className="p-3 border-t border-dark-border bg-dark-surface">
            <button 
              type="button" 
              onClick={() => setIsOpen(false)}
              className="w-full py-2 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg text-sm font-bold transition-colors shadow-md shadow-corporate-blue/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" /> Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

