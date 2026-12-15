// Saca de un respaldo todo lo que pertenece a cuentas eliminadas, para que restaurar no las reviva.
// Función pura (no toca la base ni modifica el respaldo recibido). La usa restaurar-respaldo.mjs.

export const ACCIONES_BAJA = ["cuenta.eliminar", "cuenta.eliminar_datos"];

/** Ids con una baja registrada en filas de auditoría. */
export function idsEliminadosEnAuditoria(filas) {
  return new Set((filas ?? []).filter((f) => ACCIONES_BAJA.includes(f.accion) && f.entidad_id).map((f) => f.entidad_id));
}

/**
 * @param tablas   respaldo.tablas ({ nombre: { clave, filas } })
 * @param ids      Set de ids de cuentas eliminadas
 * @returns        { tablas, omitidas: { nombre: cantidad } }
 */
export function filtrarCuentasEliminadas(tablas, ids) {
  const omitidas = {};
  const salida = Object.fromEntries(Object.entries(tablas).map(([n, t]) => [n, { ...t, filas: t.filas }]));
  if (ids.size === 0) return { tablas: salida, omitidas };

  const eliminado = (v) => typeof v === "string" && ids.has(v);
  const aplicar = (nombre, fn) => {
    if (!salida[nombre]) return;
    const antes = salida[nombre].filas;
    const filas = antes.flatMap((f) => {
      const r = fn(f);
      return r ? [r] : [];
    });
    if (filas.length !== antes.length) omitidas[nombre] = antes.length - filas.length;
    salida[nombre].filas = filas;
  };
  /** Referencias a una cuenta eliminada en columnas de autoría o revisión: quedan en null. */
  const sinReferencias = (f, columnas) => {
    const copia = { ...f };
    for (const c of columnas) if (eliminado(copia[c])) copia[c] = null;
    return copia;
  };

  aplicar("perfiles", (f) => (eliminado(f.id) ? null : f));

  const lugaresBorrados = new Set();
  aplicar("lugares", (f) => {
    if (eliminado(f.propuesto_por) && f.estado === "pendiente") {
      lugaresBorrados.add(f.id);
      return null;
    }
    return sinReferencias(f, ["propuesto_por", "revisado_por"]);
  });
  aplicar("lugar_categorias", (f) => {
    if (lugaresBorrados.has(f.lugar_id) || (eliminado(f.propuesto_por) && f.estado === "pendiente")) return null;
    return sinReferencias(f, ["propuesto_por", "revisado_por"]);
  });
  aplicar("horarios_lugar", (f) => (lugaresBorrados.has(f.lugar_id) ? null : f));
  aplicar("guardados", (f) => (eliminado(f.usuario_id) || lugaresBorrados.has(f.lugar_id) ? null : f));

  // Insignias: si la única persona responsable se dio de baja, el lugar no vuelve verificado.
  const responsables = salida.lugar_responsables?.filas ?? [];
  const conResponsable = new Set(responsables.filter((r) => !eliminado(r.usuario_id)).map((r) => r.lugar_id));
  const sinInsignia = new Set(responsables.filter((r) => eliminado(r.usuario_id) && !conResponsable.has(r.lugar_id)).map((r) => r.lugar_id));
  aplicar("lugar_responsables", (f) => (eliminado(f.usuario_id) || lugaresBorrados.has(f.lugar_id) ? null : sinReferencias(f, ["aprobado_por"])));
  if (salida.lugares) {
    salida.lugares.filas = salida.lugares.filas.map((l) => (sinInsignia.has(l.id) ? { ...l, verificado_en: null, verificado_por_rol: null } : l));
  }

  // Las fotos de la persona no se reponen: sus archivos se borraron (o se movieron, y esa fila ya existe).
  const fotosBorradas = new Set();
  aplicar("fotos", (f) => {
    if (eliminado(f.subida_por) || lugaresBorrados.has(f.lugar_id)) {
      fotosBorradas.add(f.id);
      return null;
    }
    return sinReferencias(f, ["revisado_por"]);
  });

  // conteo_votos se restaura con los números del respaldo: hay que descontar los votos omitidos.
  const descuento = new Map();
  const claveConteo = (f) => `${f.temporada_id}|${f.categoria_id}|${f.lugar_id}`;
  aplicar("votos", (f) => {
    const fuera = eliminado(f.usuario_id);
    if ((fuera || lugaresBorrados.has(f.lugar_id)) && !f.anulado) descuento.set(claveConteo(f), (descuento.get(claveConteo(f)) ?? 0) + 1);
    return fuera || lugaresBorrados.has(f.lugar_id) ? null : f;
  });
  if (salida.conteo_votos) {
    salida.conteo_votos.filas = salida.conteo_votos.filas
      .filter((f) => !lugaresBorrados.has(f.lugar_id))
      .map((f) => (descuento.has(claveConteo(f)) ? { ...f, votos: Math.max(f.votos - descuento.get(claveConteo(f)), 0) } : f));
  }

  const resenasBorradas = new Set();
  aplicar("resenas", (f) => {
    if (eliminado(f.usuario_id) || lugaresBorrados.has(f.lugar_id)) {
      resenasBorradas.add(f.id);
      return null;
    }
    return sinReferencias(f, ["respuesta_por", "revisado_por"]);
  });

  aplicar("reportes", (f) => {
    if (resenasBorradas.has(f.objetivo_id) || fotosBorradas.has(f.objetivo_id)) return null;
    const copia = sinReferencias(f, ["revisado_por"]);
    return eliminado(f.usuario_id) ? { ...copia, usuario_id: null, detalle: null } : copia;
  });
  aplicar("solicitudes_lugar", (f) =>
    eliminado(f.usuario_id) || lugaresBorrados.has(f.lugar_id) ? null : sinReferencias(f, ["resuelto_por"]),
  );

  // Lotes de anulación y cupones: las referencias a cuentas eliminadas quedan en null.
  aplicar("anulaciones_votos", (f) => sinReferencias(f, ["creado_por", "revertida_por"]));
  const cuponesBorrados = new Set();
  aplicar("cupones", (f) => {
    if (lugaresBorrados.has(f.lugar_id)) {
      cuponesBorrados.add(f.id);
      return null;
    }
    return sinReferencias(f, ["creado_por"]);
  });
  // Códigos de una cuenta eliminada: sin dueño ni voto, y los que no se usaron quedan anulados (igual que la baja).
  aplicar("cupon_codigos", (f) => {
    if (cuponesBorrados.has(f.cupon_id)) return null;
    const copia = sinReferencias(f, ["usado_por"]);
    if (!eliminado(f.usuario_id)) return copia;
    return { ...copia, usuario_id: null, voto_id: null, estado: copia.estado === "usado" ? "usado" : "anulado" };
  });

  return { tablas: salida, omitidas };
}
