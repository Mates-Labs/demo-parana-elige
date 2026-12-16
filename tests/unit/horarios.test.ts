import { describe, expect, it } from "vitest";
import { ahoraLocal, compactar, estadoHorario, type TramoCompacto } from "@/lib/horarios";

// Domingo 13/12/2026 00:00 en Paraná (UTC-3, sin horario de verano) = 03:00 UTC.
const DOMINGO_00 = Date.UTC(2026, 11, 13, 3, 0, 0);
/** Instante a las `hh:mm` de Paraná del día de la semana `dia` (0 = domingo) de esa semana. */
const en = (dia: number, hh: number, mm = 0): Date => new Date(DOMINGO_00 + ((dia * 24 + hh) * 60 + mm) * 60_000);
const h = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const tramo = (dia: number, abre: string, cierra: string): TramoCompacto => [dia, h(abre), h(cierra)];

describe("compactar", () => {
  it("acepta HH:MM y HH:MM:SS, y ordena por día y apertura", () => {
    const r = compactar([
      { dia: 2, abre: "10:00:00", cierra: "14:00:00" },
      { dia: 1, abre: "18:00", cierra: "23:00" },
      { dia: 1, abre: "09:00", cierra: "13:00" },
    ]);
    expect(r).toEqual([
      [1, 540, 780],
      [1, 1080, 1380],
      [2, 600, 840],
    ]);
  });

  it("descarta lo inválido: día fuera de rango, hora mal escrita, apertura igual al cierre", () => {
    expect(
      compactar([
        { dia: 7, abre: "09:00", cierra: "10:00" },
        { dia: -1, abre: "09:00", cierra: "10:00" },
        { dia: 1.5, abre: "09:00", cierra: "10:00" },
        { dia: 1, abre: "9:00", cierra: "10:00" },
        { dia: 1, abre: "24:00", cierra: "10:00" },
        { dia: 1, abre: "09:00", cierra: "09:00" },
      ]),
    ).toEqual([]);
  });
});

describe("ahoraLocal", () => {
  it("devuelve día y minutos en la zona del negocio, no en UTC", () => {
    // 02:30 UTC del lunes 14 = domingo 23:30 en Paraná.
    expect(ahoraLocal(new Date(Date.UTC(2026, 11, 14, 2, 30)))).toEqual({ dia: 0, minutos: 23 * 60 + 30 });
    // 03:00 UTC = medianoche en punto: lunes 00:00, nunca "24:00".
    expect(ahoraLocal(new Date(Date.UTC(2026, 11, 14, 3, 0)))).toEqual({ dia: 1, minutos: 0 });
  });
});

describe("estadoHorario", () => {
  it("sin datos nunca es 'cerrado'", () => {
    for (const d of [0, 3, 6]) {
      expect(estadoHorario([], en(d, 12)).estado).toBe("sin_dato");
      expect(estadoHorario([], en(d, 3)).estado).toBe("sin_dato");
    }
    // Tramos inválidos tampoco cuentan como datos.
    expect(estadoHorario([[9, 0, 100], [1, 500, 500]], en(1, 12)).estado).toBe("sin_dato");
  });

  it("apertura inclusiva y cierre exclusivo", () => {
    const t = [tramo(1, "09:00", "18:00")];
    expect(estadoHorario(t, en(1, 8, 59)).estado).toBe("cerrado");
    expect(estadoHorario(t, en(1, 9, 0)).estado).toBe("abierto");
    expect(estadoHorario(t, en(1, 17, 59)).estado).toBe("abierto");
    expect(estadoHorario(t, en(1, 18, 0)).estado).toBe("cerrado");
  });

  it("informa la hora de cierre y avisa 'pronto' solo con menos de 60 minutos", () => {
    const t = [tramo(1, "09:00", "18:00")];
    const medio = estadoHorario(t, en(1, 12));
    expect(medio).toMatchObject({ estado: "abierto", cierra: "18:00", pronto: false, texto: "Abierto ahora · cierra a las 18:00" });
    expect(estadoHorario(t, en(1, 17, 0))).toMatchObject({ estado: "abierto", pronto: false });
    expect(estadoHorario(t, en(1, 17, 1))).toMatchObject({ estado: "abierto", pronto: true, texto: "Cierra pronto · a las 18:00" });
  });

  it("cierra de madrugada: un tramo que cruza la medianoche pertenece al día en que abre", () => {
    const t = [tramo(5, "20:00", "02:00")]; // viernes 20:00 a sábado 02:00
    expect(estadoHorario(t, en(5, 19, 59)).estado).toBe("cerrado");
    expect(estadoHorario(t, en(5, 23, 0))).toMatchObject({ estado: "abierto", cierra: "02:00" });
    expect(estadoHorario(t, en(6, 1, 59)).estado).toBe("abierto");
    expect(estadoHorario(t, en(6, 2, 0)).estado).toBe("cerrado");
    // El sábado a las 23:00 no es parte del tramo del viernes.
    expect(estadoHorario(t, en(6, 23, 0)).estado).toBe("cerrado");
  });

  it("de sábado a domingo: el derrame pasa a la semana siguiente", () => {
    const t = [tramo(6, "22:00", "03:00")];
    expect(estadoHorario(t, en(6, 23, 0)).estado).toBe("abierto");
    expect(estadoHorario(t, en(0, 2, 59))).toMatchObject({ estado: "abierto", cierra: "03:00" });
    expect(estadoHorario(t, en(0, 3, 0)).estado).toBe("cerrado");
  });

  it("de domingo a lunes", () => {
    const t = [tramo(0, "22:00", "02:00")];
    expect(estadoHorario(t, en(0, 21, 59)).estado).toBe("cerrado");
    expect(estadoHorario(t, en(0, 23, 30)).estado).toBe("abierto");
    expect(estadoHorario(t, en(1, 1, 59))).toMatchObject({ estado: "abierto", cierra: "02:00" });
    expect(estadoHorario(t, en(1, 2, 0)).estado).toBe("cerrado");
  });

  it("24 horas: tramos de 00:00 a 23:59 todos los días son un solo bloque continuo", () => {
    const t: TramoCompacto[] = [0, 1, 2, 3, 4, 5, 6].map((d) => [d, 0, 23 * 60 + 59]);
    for (const [d, hh, mm] of [[0, 0, 0], [3, 12, 0], [6, 23, 59], [2, 0, 0]] as const) {
      expect(estadoHorario(t, en(d, hh, mm))).toEqual({ estado: "abierto", cierra: null, pronto: false, texto: "Abierto ahora · las 24 horas" });
    }
  });

  it("cerrado: dice cuándo vuelve a abrir (hoy, mañana o el día)", () => {
    const t = [tramo(1, "09:00", "18:00"), tramo(3, "09:00", "18:00")];
    expect(estadoHorario(t, en(1, 20, 0))).toMatchObject({ estado: "cerrado", abre: { dia: 3, hora: "09:00" }, texto: "Cerrado · abre el miércoles a las 09:00" });
    expect(estadoHorario(t, en(0, 12, 0))).toMatchObject({ estado: "cerrado", abre: { dia: 1, hora: "09:00" }, texto: "Cerrado · abre mañana a las 09:00" });
    expect(estadoHorario(t, en(1, 6, 0))).toMatchObject({ estado: "cerrado", texto: "Cerrado · abre hoy a las 09:00" });
    // La próxima apertura puede estar en la semana siguiente.
    expect(estadoHorario(t, en(5, 12, 0))).toMatchObject({ estado: "cerrado", abre: { dia: 1, hora: "09:00" }, texto: "Cerrado · abre el lunes a las 09:00" });
  });

  it("cerrado a menos de una hora de abrir avisa 'Abre pronto'", () => {
    const t = [tramo(1, "09:00", "18:00")];
    expect(estadoHorario(t, en(1, 8, 30))).toMatchObject({ estado: "cerrado", pronto: true, texto: "Abre pronto · a las 09:00" });
    expect(estadoHorario(t, en(1, 8, 0))).toMatchObject({ estado: "cerrado", pronto: false });
  });

  it("dos tramos en el mismo día (corte de mediodía)", () => {
    const t = [tramo(2, "09:00", "13:00"), tramo(2, "17:00", "23:00")];
    expect(estadoHorario(t, en(2, 15, 0)).estado).toBe("cerrado");
    expect(estadoHorario(t, en(2, 15, 0))).toMatchObject({ abre: { dia: 2, hora: "17:00" } });
    expect(estadoHorario(t, en(2, 20, 0)).estado).toBe("abierto");
  });

  describe("la zona es la del negocio, no la del dispositivo", () => {
    const original = process.env.TZ;
    const t = [tramo(1, "09:00", "18:00")];
    const instante = en(1, 12, 0); // lunes 12:00 en Paraná = 15:00 UTC

    it.each(["Asia/Tokyo", "Pacific/Auckland", "America/Los_Angeles", "UTC"])("con el dispositivo en %s", (zona) => {
      process.env.TZ = zona;
      try {
        // Control: el cambio de zona del proceso tuvo efecto (la hora "de dispositivo" difiere o es la de UTC).
        const horaDispositivo = instante.getHours();
        if (zona !== "UTC") expect(horaDispositivo).not.toBe(12);
        expect(estadoHorario(t, instante)).toMatchObject({ estado: "abierto", cierra: "18:00" });
        expect(ahoraLocal(instante)).toEqual({ dia: 1, minutos: 12 * 60 });
        // 01:00 en Tokio del lunes sería "madrugada" para quien confíe en la hora local: acá sigue siendo domingo en Paraná.
        expect(estadoHorario(t, new Date(Date.UTC(2026, 11, 13, 16, 0))).estado).toBe("cerrado");
      } finally {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
      }
    });
  });
});
