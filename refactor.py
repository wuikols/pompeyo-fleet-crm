import re

with open('src/components/NewClientModal.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# 1. Insert tabs navigation at the top
code = code.replace(
    '<div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-8">',
    '''<div className="px-6 pt-4 border-b border-dark-border flex gap-4 overflow-x-auto custom-scrollbar shrink-0 bg-dark-bg">
            {['empresa', 'comercial', 'contactos', 'asignacion'].map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab as any)}
                className={`px-4 py-3 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${activeTab === tab ? 'border-corporate-blue text-corporate-blue' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
              >
                {tab === 'empresa' && 'Empresa & Rep. Legales'}
                {tab === 'comercial' && 'Comercial & Flota'}
                {tab === 'contactos' && 'Contactos Comerciales'}
                {tab === 'asignacion' && 'Responsable & Convenio'}
              </button>
            ))}
          </div>
          <div className="p-6 overflow-y-auto custom-scrollbar flex-1">'''
)

# Extract commercial fields (Industria, Cantidad Vehiculos, Renovacion)
commercial_regex = re.compile(r'({\/\* Fila 2: Industria \/ Rubro - Cantidad de Vehículos \*\/}[\s\S]*?)(?={\/\* Fila 3: Región - Provincia - Comuna \*\/})')
commercial_match = commercial_regex.search(code)
commercial_block = commercial_match.group(1) if commercial_match else ''
code = code.replace(commercial_block, '')

# Now, we wrap sections:
# 1. Empresa
code = code.replace(
    '            {/* Información de la Empresa */}\n            <div>',
    '            {/* Información de la Empresa */}\n            {activeTab === "empresa" && (\n            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">\n              <div>'
)

# 2. End of Empresa, insert Representantes Legales, then close Empresa and open Comercial
site_regex = re.compile(r'(onChange={\(e\) => setFormData\({ \.\.\.formData, website: e\.target\.value }\)}\s*\/>\s*<\/div>\s*<\/div>\s*<\/div>\s*<\/div>)')

legal_rep_ui = r'''$1
              {/* Representantes Legales */}
              <div className="pt-4 mt-6 border-t border-dark-border/50">
                <h3 className="text-sm font-bold text-corporate-blue uppercase tracking-wider mb-4 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Representantes Legales
                </h3>
                <div className="space-y-4">
                  {formData.legalRepresentatives.map((rep, index) => (
                    <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-800/30 rounded-xl border border-dark-border relative group">
                      <button type="button" onClick={() => removeLegalRepresentative(index)} className="absolute top-3 right-3 text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">Nombre Completo *</label>
                        <input required type="text" value={rep.name} onChange={(e) => updateLegalRepresentative(index, 'name', e.target.value)} className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none text-sm placeholder:text-slate-600" placeholder="Ej: Juan Pérez" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-300">RUT *</label>
                        <input required type="text" value={rep.rut} onChange={(e) => updateLegalRepresentative(index, 'rut', formatRut(e.target.value))} className="w-full bg-slate-900/50 border border-dark-border rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-corporate-blue outline-none text-sm placeholder:text-slate-600" placeholder="Ej: 12.345.678-9" />
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={addLegalRepresentative} className="w-full py-3 border-2 border-dashed border-dark-border hover:border-corporate-blue text-slate-400 hover:text-corporate-blue rounded-xl font-medium transition-all flex items-center justify-center gap-2 text-sm">
                    <Plus className="w-4 h-4" /> Añadir Representante Legal
                  </button>
                </div>
              </div>
            </div>
            )}

            {/* Comercial y Flota */}
            {activeTab === 'comercial' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <h3 className="text-sm font-bold text-corporate-blue uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  Información Comercial y Flota
                </h3>
                <div className="space-y-6">
''' + commercial_block + '''                </div>
              </div>
            </div>
            )}
'''
code = site_regex.sub(legal_rep_ui, code)

# 3. Contactos
code = code.replace(
    '            {/* Contacto Principal */}\n            <div>',
    '            {/* Contacto Principal */}\n            {activeTab === "contactos" && (\n            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">\n              <div>'
)

# 4. End Contactos, start Asignacion
code = code.replace(
    '            {/* Ejecutivo Responsable y Convenios */}\n            <div>',
    '            </div>\n            )}\n\n            {/* Ejecutivo Responsable y Convenios */}\n            {activeTab === "asignacion" && (\n            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">\n              <div>'
)

# 5. End Asignacion at the bottom
code = code.replace(
    '          </div>\n\n          <div className="p-6 border-t border-dark-border flex justify-end gap-3 shrink-0 bg-dark-surface">',
    '              </div>\n            </div>\n            )}\n          </div>\n\n          <div className="p-6 border-t border-dark-border flex justify-end gap-3 shrink-0 bg-dark-surface">'
)

with open('src/components/NewClientModal.tsx', 'w', encoding='utf-8') as f:
    f.write(code)
