import { Suspense } from "react";
import { Cargando, RequierePermiso } from "@/components/ui";
import { DetallePlanta } from "@/components/rendimiento/detalle-planta";

export default async function PlantaPage(props: PageProps<"/rendimiento/planta/[id]">) {
  const { id } = await props.params;
  return (
    <RequierePermiso permisos={["PROD_RENDIMIENTO"]} titulo="Rendimiento">
      <Suspense fallback={<Cargando />}>
        <DetallePlanta id={Number(id)} />
      </Suspense>
    </RequierePermiso>
  );
}