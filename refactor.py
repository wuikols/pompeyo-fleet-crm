import re

file_path = r"C:\Users\mayko\Desktop\Respaldo\Pompeyo Project\Pompeyo\fleet-crm\src\components\NewClientModal.tsx"
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Add Check icon to lucide-react import
content = re.sub(
    r'import \{ X, Building2, User, Phone, Mail, MapPin, Briefcase, Plus, Trash2, Car, AlertCircle, Globe, Search, ExternalLink \}',
    'import { X, Building2, User, Phone, Mail, MapPin, Briefcase, Plus, Trash2, Car, AlertCircle, Globe, Search, ExternalLink, Check, ChevronRight, ChevronLeft }',
    content
)

# Add step state
state_injection = """  const [currentStep, setCurrentStep] = useState(1);
  const steps = [
    { id: 1, title: "Empresa", icon: Building2 },
    { id: 2, title: "Ubicación", icon: MapPin },
    { id: 3, title: "Comercial", icon: Briefcase },
    { id: 4, title: "Contactos", icon: User },
  ];

  const handleNext = () => {
    if (currentStep < 4) setCurrentStep(currentStep + 1);
  };
  const handlePrev = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };"""

content = content.replace('const isEditMode = !!initialData;', 'const isEditMode = !!initialData;\n' + state_injection)


# Replace the form structure
form_start = content.find('<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">')
form_end = content.find('</form>') + 7

original_form = content[form_start:form_end]
new_form = original_form

# Add stepper header at the beginning of the form
stepper_header = """
          <div className="px-6 py-5 border-b border-dark-border bg-dark-bg/50 shrink-0">
            <div className="flex items-center justify-between relative max-w-2xl mx-auto">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-0.5 bg-dark-border z-0"></div>
              <div 
                className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 bg-corporate-blue z-0 transition-all duration-300" 
                style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
              ></div>
              {steps.map((step, idx) => {
                const isActive = currentStep === step.id;
                const isPast = currentStep > step.id;
                return (
                  <div key={step.id} className="relative z-10 flex flex-col items-center gap-2 bg-transparent px-2" onClick={() => setCurrentStep(step.id)}>
                    <button type="button" className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${isActive ? 'border-corporate-blue bg-corporate-blue/20 text-corporate-blue shadow-[0_0_15px_rgba(0,77,230,0.3)] scale-110' : isPast ? 'border-corporate-blue bg-corporate-blue text-white' : 'border-dark-border bg-dark-surface text-slate-500 hover:border-slate-500'}`}>
                      {isPast ? <Check className="w-5 h-5" /> : <step.icon className="w-4 h-4" />}
                    </button>
                    <span className={`absolute -bottom-6 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider transition-colors ${isActive ? 'text-corporate-blue' : isPast ? 'text-slate-300' : 'text-slate-500'}`}>{step.title}</span>
                  </div>
                );
              })}
            </div>
          </div>
"""

new_form = new_form.replace('<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">', '<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">' + stepper_header)


# Step 1: Empresa
new_form = new_form.replace('{/* Información de la Empresa */}', '{currentStep === 1 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Información de la Empresa */}')
new_form = new_form.replace('{/* Fila 3: Región - Provincia - Comuna */}', '</div>)}\\n{currentStep === 2 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Fila 3: Región - Provincia - Comuna */}')
new_form = new_form.replace('{/* Fila Canales */}', '</div>)}\\n{currentStep === 3 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Fila Canales */}')

# Extract Fila Renovacion
renov_start = new_form.find('{/* Fila Renovación de Flota */}')
renov_end = new_form.find('{/* Fila 3: Región - Provincia - Comuna */}')
renov_block = new_form[renov_start:renov_end]

new_form = new_form.replace(renov_block, '')
new_form = new_form.replace('{/* Fila Canales */}', renov_block + '\\n{/* Fila Canales */}')

new_form = new_form.replace('{/* Representantes Legales */}', '</div>)}\\n{currentStep === 4 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Representantes Legales */}')

new_form = new_form.replace('<div className="p-6 border-t border-dark-border flex justify-end gap-3 shrink-0 bg-dark-surface">', '</div>)}\\n          </div>\\n\\n          <div className="p-6 border-t border-dark-border flex justify-between shrink-0 bg-dark-surface">')

old_buttons = """            <button 
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-slate-300 hover:text-white font-medium transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isEditMode && !!rutSearchResult && rutSearchResult !== "loading"}
              className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
            >
              {isEditMode ? "Guardar Cambios" : "Crear Cliente"}
            </button>"""

new_buttons = """            <div>
              <button 
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-slate-400 hover:text-white font-medium transition-colors"
              >
                Cancelar
              </button>
            </div>
            <div className="flex gap-3">
              {currentStep > 1 && (
                <button 
                  type="button"
                  onClick={handlePrev}
                  className="px-5 py-2.5 bg-dark-surface hover:bg-slate-800 text-white rounded-lg font-medium transition-all flex items-center gap-2 border border-dark-border"
                >
                  <ChevronLeft className="w-4 h-4" /> Anterior
                </button>
              )}
              {currentStep < 4 ? (
                <button 
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2.5 bg-corporate-blue hover:bg-corporate-blueDark text-white rounded-lg font-medium shadow-[0_0_15px_rgba(0,77,230,0.4)] transition-all flex items-center gap-2"
                >
                  Siguiente <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!isEditMode && !!rutSearchResult && rutSearchResult !== "loading"}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  <Check className="w-4 h-4" /> {isEditMode ? "Guardar Cambios" : "Finalizar y Crear"}
                </button>
              )}
            </div>"""

new_form = new_form.replace(old_buttons, new_buttons)

content = content.replace(original_form, new_form)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Done")
