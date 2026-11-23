import { Suspense } from "react";
import { Activity } from "lucide-react";
import { Cargando, Encabezado, RequierePermiso } from "@/components/ui";
import { EstadoLoteVista } from "@/components/estado/estado-lote";

export default function EstadoPage() {
  return (
    <RequierePermiso permisos={["PROD_RENDIMIENTO"]} titulo="Estado del cultivo">
      <div className="space-y-6">
        <Encabezado
          icono={<Activity size={24} />}
          titulo="Estado del cultivo"
          descripcion="Sanidad, condiciones ambientales e insumos aplicados de cada lote, junto a su producción."
        />
        <Suspense fallback={<Cargando />}>
          <EstadoLoteVista />
        </Suspense>
      </div>
    </RequierePermiso>
  );
}