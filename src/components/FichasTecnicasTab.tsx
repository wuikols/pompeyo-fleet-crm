import { useState, useEffect, useRef } from "react";
import { Plus, Trash2, FileText, Search, Loader2, UploadCloud, X } from "lucide-react";
import { format } from "date-fns";

export default function FichasTecnicasTab({ isPowerUser }: { isPowerUser: boolean }) {
  const [sheets, setSheets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);

  const fetchSheets = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fichas-tecnicas");
      if (res.ok) setSheets(await res.json());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSheets();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta Ficha Técnica?")) return;
    try {
      const res = await fetch(`/api/fichas-tecnicas/${id}`, { method: "DELETE" });
      if (res.ok) fetchSheets();
    } catch (e) {
      console.error(e);
    }
  };

  const filteredSheets = sheets.filter(
    (s) =>
      s.brand.toLowerCase().includes(search.toLowerCase()) ||
      s.model.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-glass-gradient backdrop-blur-xl border border-dark-border rounded-2xl shadow-glass p-6 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-dark-border">
        <div>
          <h2 className="text-xl font-semibold text-white">Fichas Técnicas</h2>
          <p className="text-sm text-slate-400">Asocia PDFs técnicos a cada marca y modelo</p>
        </div>
        {isPowerUser && (
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-corporate-blue text-white rounded-lg hover:bg-blue-600 transition-colors font-medium flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Nueva Ficha
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por marca o modelo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900/50 border border-dark-border rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <Loader2 className="w-8 h-8 text-corporate-blue animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dark-border">
                <th className="py-3 px-4 text-sm font-semibold text-slate-300">Marca</th>
                <th className="py-3 px-4 text-sm font-semibold text-slate-300">Modelo</th>
                <th className="py-3 px-4 text-sm font-semibold text-slate-300">Archivo</th>
                <th className="py-3 px-4 text-sm font-semibold text-slate-300 hidden sm:table-cell">Subido por</th>
                <th className="py-3 px-4 text-sm font-semibold text-slate-300 hidden sm:table-cell">Fecha</th>
                {isPowerUser && <th className="py-3 px-4 text-sm font-semibold text-slate-300 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filteredSheets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No se encontraron fichas técnicas.
                  </td>
                </tr>
              ) : (
                filteredSheets.map((s) => (
                  <tr key={s.id} className="border-b border-dark-border/50 hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 text-white font-medium">{s.brand}</td>
                    <td className="py-3 px-4 text-slate-300">{s.model}</td>
                    <td className="py-3 px-4 text-slate-300">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-red-400" />
                        <span className="truncate max-w-[150px]" title={s.originalName}>{s.originalName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-sm hidden sm:table-cell">{s.uploadedByName || "N/A"}</td>
                    <td className="py-3 px-4 text-slate-400 text-sm hidden sm:table-cell">
                      {format(new Date(s.createdAt), "dd MMM yyyy")}
                    </td>
                    {isPowerUser && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(s.id)}
                          className="p-2 text-red-400 hover:text-red-300 hover:bg-red-400/10 rounded-lg transition-colors"
                          title="Eliminar ficha"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <UploadModal
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            fetchSheets();
          }}
        />
      )}
    </div>
  );
}

function UploadModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    // Fetch unique brands and models from pricelist/vehicles
    fetch("/api/vehicles?distinct=brand")
      .then(res => res.json())
      .then(data => {
         // Assuming API returns array of vehicles or strings. For simplicity, just fetch all vehicles and extract unique.
         fetch("/api/vehicles")
           .then(r => r.json())
           .then(vehicles => {
             const uniqueBrands = Array.from(new Set(vehicles.map((v: any) => v.brand))) as string[];
             setBrands(uniqueBrands.sort());
           });
      });
  }, []);

  const handleBrandChange = async (brand: string) => {
    setSelectedBrand(brand);
    setSelectedModel("");
    if (brand) {
      const res = await fetch(`/api/vehicles?brand=${encodeURIComponent(brand)}`);
      const data = await res.json();
      const uniqueModels = Array.from(new Set(data.map((v: any) => v.model))) as string[];
      setModels(uniqueModels.sort());
    } else {
      setModels([]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      if (f.type !== "application/pdf") {
        alert("Por favor selecciona un archivo PDF.");
        return;
      }
      setFile(f);
    }
  };

  const handleSave = () => {
    if (!selectedBrand || !selectedModel || !file) return;
    setUploading(true);

    const reader = new FileReader();
    reader.onload = async () => {
      const fileData = reader.result as string; // base64
      try {
        const res = await fetch("/api/fichas-tecnicas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brand: selectedBrand,
            model: selectedModel,
            originalName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            fileData
          })
        });
        if (res.ok) {
          onSuccess();
        } else {
          alert("Error al subir el archivo.");
        }
      } catch (e) {
        console.error(e);
        alert("Error de red.");
      }
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-slate-900 border border-dark-border rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
        <div className="p-4 border-b border-dark-border flex items-center justify-between bg-slate-900/50">
          <h2 className="font-semibold text-white">Subir Ficha Técnica</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 flex-1 overflow-y-auto">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Marca</label>
            <select
              value={selectedBrand}
              onChange={(e) => handleBrandChange(e.target.value)}
              className="w-full bg-slate-950 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue"
            >
              <option value="">Selecciona una marca...</option>
              {brands.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Modelo</label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              disabled={!selectedBrand}
              className="w-full bg-slate-950 border border-dark-border rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-corporate-blue disabled:opacity-50"
            >
              <option value="">Selecciona un modelo...</option>
              {models.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2">
            <label className="text-sm font-medium text-slate-300">Archivo PDF</label>
            <div className="border-2 border-dashed border-dark-border rounded-xl p-6 text-center hover:bg-slate-800/30 transition-colors relative">
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadCloud className="w-8 h-8 text-corporate-blue mx-auto mb-2" />
              {file ? (
                <p className="text-sm text-green-400 font-medium truncate px-4">{file.name}</p>
              ) : (
                <>
                  <p className="text-sm text-white font-medium">Haz clic o arrastra un PDF</p>
                  <p className="text-xs text-slate-400 mt-1">Máximo 10MB</p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-dark-border bg-slate-900/50 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-slate-300 hover:text-white font-medium">Cancelar</button>
          <button
            onClick={handleSave}
            disabled={!selectedBrand || !selectedModel || !file || uploading}
            className="px-6 py-2 bg-corporate-blue text-white rounded-lg hover:bg-blue-600 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Guardar Ficha"}
          </button>
        </div>
      </div>
    </div>
  );
}
