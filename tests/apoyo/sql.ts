// Conexión directa a Postgres local para preparar y limpiar datos de prueba (cosas que la API no permite,
// como envejecer una cuenta o crear un cupón activo). Pasa siempre por la guarda de base-local.ts.

import { Client } from "pg";
import { exigirHostLocal, type EntornoLocal } from "./base-local";

export async function conectarSql(entorno: EntornoLocal): Promise<Client> {
  exigirHostLocal(entorno.dbUrl, "SUPABASE_LOCAL_DB_URL");
  const cliente = new Client({ connectionString: entorno.dbUrl });
  await cliente.connect();
  return cliente;
}
