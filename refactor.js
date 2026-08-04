const fs = require('fs');
const path = require('path');

const filePath = path.resolve('C:\\Users\\mayko\\Desktop\\Respaldo\\Pompeyo Project\\Pompeyo\\fleet-crm\\src\\components\\NewClientModal.tsx');
let content = fs.readFileSync(filePath, 'utf-8');

// Add Check icon to lucide-react import
content = content.replace(
    /import \{ X, Building2, User, Phone, Mail, MapPin, Briefcase, Plus, Trash2, Car, AlertCircle, Globe, Search, ExternalLink \}/,
    'import { X, Building2, User, Phone, Mail, MapPin, Briefcase, Plus, Trash2, Car, AlertCircle, Globe, Search, ExternalLink, Check, ChevronRight, ChevronLeft }'
);

// Add step state
const stateInjection = `  const [currentStep, setCurrentStep] = useState(1);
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
  };`;

content = content.replace('const isEditMode = !!initialData;', 'const isEditMode = !!initialData;\n' + stateInjection);

// Replace the form structure
const formStart = content.indexOf('<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">');
const formEnd = content.indexOf('</form>') + 7;

const originalForm = content.slice(formStart, formEnd);
let newForm = originalForm;

// Add stepper header at the beginning of the form
const stepperHeader = `
          <div className="px-6 py-5 border-b border-dark-border bg-dark-bg/50 shrink-0">
            <div className="flex items-center justify-between relative max-w-2xl mx-auto">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-0.5 bg-dark-border z-0"></div>
              <div 
                className="absolute left-0 top-1/2 -translate-y-1/2 h-0.5 bg-corporate-blue z-0 transition-all duration-300" 
                style={{ width: \`\${((currentStep - 1) / (steps.length - 1)) * 100}%\` }}
              ></div>
              {steps.map((step, idx) => {
                const isActive = currentStep === step.id;
                const isPast = currentStep > step.id;
                return (
                  <div key={step.id} className="relative z-10 flex flex-col items-center gap-2 bg-transparent px-2 cursor-pointer" onClick={() => setCurrentStep(step.id)}>
                    <button type="button" className={\`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 \${isActive ? 'border-corporate-blue bg-corporate-blue/20 text-corporate-blue shadow-[0_0_15px_rgba(0,77,230,0.3)] scale-110' : isPast ? 'border-corporate-blue bg-corporate-blue text-white' : 'border-dark-border bg-dark-surface text-slate-500 hover:border-slate-500'}\`}>
                      {isPast ? <Check className="w-5 h-5" /> : <step.icon className="w-4 h-4" />}
                    </button>
                    <span className={\`absolute -bottom-6 whitespace-nowrap text-[10px] font-bold uppercase tracking-wider transition-colors \${isActive ? 'text-corporate-blue' : isPast ? 'text-slate-300' : 'text-slate-500'}\`}>{step.title}</span>
                  </div>
                );
              })}
            </div>
          </div>
`;

newForm = newForm.replace('<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">', '<form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">' + stepperHeader);

newForm = newForm.replace('{/* Información de la Empresa */}', '{currentStep === 1 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Información de la Empresa */}');
newForm = newForm.replace('{/* Fila 3: Región - Provincia - Comuna */}', '</div>)}\\n{currentStep === 2 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Fila 3: Región - Provincia - Comuna */}');
newForm = newForm.replace('{/* Fila Canales */}', '</div>)}\\n{currentStep === 3 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Fila Canales */}');

const renovStart = newForm.indexOf('{/* Fila Renovación de Flota */}');
const renovEnd = newForm.indexOf('{/* Fila 3: Región - Provincia - Comuna */}');
const renovBlock = newForm.slice(renovStart, renovEnd);

newForm = newForm.replace(renovBlock, '');
newForm = newForm.replace('{/* Fila Canales */}', renovBlock + '\\n{/* Fila Canales */}');

newForm = newForm.replace('{/* Representantes Legales */}', '</div>)}\\n{currentStep === 4 && (<div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8">\\n{/* Representantes Legales */}');

newForm = newForm.replace('<div className="p-6 border-t border-dark-border flex justify-end gap-3 shrink-0 bg-dark-surface">', '</div>)}\\n          </div>\\n\\n          <div className="p-6 border-t border-dark-border flex justify-between shrink-0 bg-dark-surface">');

const oldButtons = `            <button 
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
            </button>`;

const newButtons = `            <div>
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
            </div>`;

newForm = newForm.replace(oldButtons, newButtons);
newForm = newForm.replace(/<h3 className="text-sm font-bold text-corporate-blue uppercase tracking-wider mb-4 flex items-center gap-2">[\s\S]*?<\/h3>/, ''); // Remove Empresa header to make it clean

content = content.replace(originalForm, newForm);

fs.writeFileSync(filePath, content, 'utf-8');
console.log("Success");
