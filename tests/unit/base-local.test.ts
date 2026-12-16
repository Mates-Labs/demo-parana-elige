import { describe, expect, it } from "vitest";
import { cargarEntornoLocal, exigirHostLocal } from "../apoyo/base-local";

const local = {
  SUPABASE_LOCAL_URL: "http://127.0.0.1:54321",
  SUPABASE_LOCAL_PUBLISHABLE_KEY: "publicable",
  SUPABASE_LOCAL_SECRET_KEY: "secreta",
  SUPABASE_LOCAL_DB_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
};

describe("guarda de base local", () => {
  it("sin variables devuelve null (las pruebas de base se saltean)", () => {
    expect(cargarEntornoLocal({})).toBeNull();
    // Las claves de la web NO cuentan: solo el prefijo SUPABASE_LOCAL_*.
    expect(cargarEntornoLocal({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co", SUPABASE_SECRET_KEY: "x" })).toBeNull();
  });

  it("acepta 127.0.0.1 y localhost", () => {
    expect(cargarEntornoLocal(local)).toMatchObject({ url: "http://127.0.0.1:54321" });
    expect(cargarEntornoLocal({ ...local, SUPABASE_LOCAL_URL: "http://localhost:54321", SUPABASE_LOCAL_DB_URL: "postgresql://postgres:postgres@localhost:54322/postgres" })).not.toBeNull();
  });

  it.each([
    "https://kfemvbqxpxldiexlwfzl.supabase.co",
    "http://127.0.0.1.evil.com:54321",
    "http://localhost@evil.com",
    "http://0.0.0.0:54321",
    "http://192.168.1.10:54321",
    "no es una url",
  ])("aborta si la URL de la API es %s", (url) => {
    expect(() => cargarEntornoLocal({ ...local, SUPABASE_LOCAL_URL: url })).toThrow(/\[base-local\]/);
  });

  it("aborta si la conexión directa a Postgres no es local, aunque la API lo sea", () => {
    expect(() => cargarEntornoLocal({ ...local, SUPABASE_LOCAL_DB_URL: "postgresql://postgres:x@db.kfemvbqxpxldiexlwfzl.supabase.co:5432/postgres" })).toThrow(/SUPABASE_LOCAL_DB_URL/);
  });

  it("aborta si la configuración está a medias", () => {
    expect(() => cargarEntornoLocal({ SUPABASE_LOCAL_URL: local.SUPABASE_LOCAL_URL })).toThrow(/faltan/);
  });

  it("exigirHostLocal rechaza lo que no se puede interpretar", () => {
    expect(() => exigirHostLocal("", "X")).toThrow(/\[base-local\]/);
    expect(() => exigirHostLocal("http://127.0.0.1:1", "X")).not.toThrow();
  });
});
