import { Suspense } from "react";
import { TrendingUp } from "lucide-react";
import { Cargando, Encabezado, RequierePermiso } from "@/components/ui";
import { RendimientoLote } from "@/components/rendimiento/rendimiento-lote";

export default function RendimientoPage() {
  return (
    <RequierePermiso permisos={["PROD_RENDIMIENTO"]} titulo="Rendimiento">
      <div className="space-y-6">
        <Encabezado
          icono={<TrendingUp size={24} />}
          titulo="Rendimiento"
          descripcion="Producción de cada planta y lote, a partir de las cosechas registradas por los estudiantes."
        />
        <Suspense fallback={<Cargando />}>
          <RendimientoLote />
        </Suspense>
      </div>
    </RequierePermiso>
  );
}