# Lo Mejor de Paraná

Web donde la gente de Paraná (Entre Ríos) vota y muestra lo mejor de su ciudad: comida, paisajes, lugares y salidas.
Un proyecto de **[Litoral Labs](https://www.instagram.com/litorallabs/)**.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth con Google, Storage) · Leaflet + OpenStreetMap · Vercel.

> **Estado:** Fase 1 terminada (estructura, base de datos y login con Google). La interfaz rediseñada funciona hoy en [modo simulación](#modo-simulación-versión-de-prueba-actual), sin backend. Ver [Fases](#11-fases).

### Qué se hizo hasta ahora

En verde, lo terminado. En gris, lo que falta. El detalle de cada fase está en [Fases](#11-fases).

```mermaid
flowchart TB
  subgraph F1["✅ Fase 1 · Base y login"]
    direction LR
    a1["Proyecto Next.js 16<br/>+ Tailwind + Supabase"]
    a2["Base de datos<br/>13 tablas + vistas de ranking"]
    a3["Voto seguro<br/>1 por categoría, límite,<br/>IP con hash, alertas"]
    a4["Permisos (RLS)<br/>y depósito de fotos"]
    a5["Login con Google"]
    a6["Categorías y lugares<br/>de EJEMPLO"]
  end

  subgraph D["✅ Diseño · todas las pantallas"]
    direction LR
    d1["Identidad visual<br/>colores, letras, logo"]
    d2["Ilustraciones<br/>propias"]
    d3["Pantallas en<br/>escritorio y celular"]
    d4["Votación<br/>simulada"]
    d5["Prototipo<br/>del admin"]
    d6["Sistema de diseño<br/>en /diseno"]
  end

  subgraph F2["⏳ Fase 2 · Votación real"]
    direction LR
    b1["Rankings con<br/>datos reales"]
    b2["Votar de verdad"]
    b3["Números en vivo"]
  end

  subgraph F3["⏳ Fase 3 · Lugares y mapa"]
    direction LR
    c1["Perfil real<br/>de cada lugar"]
    c2["Mapa de<br/>OpenStreetMap"]
  end

  subgraph F4["⏳ Fase 4 · Participación y admin"]
    direction LR
    e1["Proponer lugares"]
    e2["Subir fotos"]
    e3["Panel admin real"]
  end

  subgraph F5["⏳ Fase 5 · Lanzamiento"]
    direction LR
    g1["Imágenes para<br/>historias de Instagram"]
    g2["Pulido final<br/>y dominio"]
  end

  F1 --> D --> F2 --> F3 --> F4 --> F5

  style F1 fill:#e7f0dc,stroke:#4b7530,stroke-width:2px,color:#172943
  style D fill:#e7f0dc,stroke:#4b7530,stroke-width:2px,color:#172943
  style F2 fill:#f4f5f7,stroke:#a3aab5,stroke-dasharray:5 5,color:#172943
  style F3 fill:#f4f5f7,stroke:#a3aab5,stroke-dasharray:5 5,color:#172943
  style F4 fill:#f4f5f7,stroke:#a3aab5,stroke-dasharray:5 5,color:#172943
  style F5 fill:#f4f5f7,stroke:#a3aab5,stroke-dasharray:5 5,color:#172943
```

---

## Modo simulación (versión de prueba actual)

Por ahora la web **no usa el backend**: todo lo que ve la gente sale de una capa de simulación que corre solo en el navegador. Se puede levantar con `npm run dev` sin Supabase ni variables de entorno.

**Qué está simulado**

- **Rankings, lugares, votos y tendencia semanal:** datos fijos en `src/lib/simulacion/datos.ts` (los lugares para pasear son reales, con fotos de Wikimedia Commons y su crédito; restaurantes, bares y cafés tienen nombres ficticios).
- **Consultas:** `src/lib/simulacion/consultas.ts` devuelve lo mismo que devolverían `src/lib/datos/*` (mismas formas: `LugarDetalle`, ranking con puestos, índice de búsqueda, lugares del mapa).
- **Sesión, votos y propuestas:** `src/lib/simulacion/store.ts` guarda todo en `localStorage` (clave `parana-elige:simulacion:v1`). "Continuar con Google" simula el ingreso (usuaria de prueba "Lucía Ferreyra") y completa el voto pendiente. Votar, cambiar o quitar el voto y proponer un lugar responden con el mismo formato `Resultado` que las acciones reales.
- **Interfaz:** `ProveedorParticipacion` (`src/components/participacion/`) abre la hoja de ingreso y la de "Sumá un lugar"; `BotonGoogleSim` imita el botón oficial.

**Qué no se tocó:** `src/lib/datos/*`, `src/lib/acciones/*`, `src/lib/supabase/*`, `src/lib/auth.ts`, `src/app/auth/*`, `supabase/*` y la lógica de `/admin` siguen intactos y listos para usar.

**Cómo volver a lo real**

1. En las páginas y componentes, cambiar los imports de `@/lib/simulacion/consultas` por las funciones equivalentes de `@/lib/datos/*` (son async: agregar `await`).
2. En `useVotar` y `FormularioPropuesta`, reemplazar `votar` / `proponerLugar` de `@/lib/simulacion/store` por las server actions de `@/lib/acciones/*`, y la sesión de `useSimulacion()` por la sesión de Supabase.
3. Cambiar `BotonGoogleSim` por `src/components/auth/BotonGoogle.tsx` (el real, que sigue en el repo).
4. Borrar `src/lib/simulacion/` y la leyenda "Versión de prueba" del pie.

---

## Índice

1. [Requisitos](#1-requisitos)
2. [Crear el proyecto en Supabase](#2-crear-el-proyecto-en-supabase)
3. [Crear las tablas (migraciones) y cargar los datos de ejemplo](#3-crear-las-tablas-migraciones-y-cargar-los-datos-de-ejemplo)
4. [Configurar el login con Google](#4-configurar-el-login-con-google)
5. [Correr el proyecto en local](#5-correr-el-proyecto-en-local)
6. [Hacerse admin](#6-hacerse-admin)
7. [Deploy en Vercel](#7-deploy-en-vercel)
8. [Cómo está armado](#8-cómo-está-armado)
9. [Anti-fraude](#9-anti-fraude)
10. [Antes de lanzar](#10-antes-de-lanzar)
11. [Fases: qué hace cada una y qué hay que agregar](#11-fases)

---

## 1. Requisitos

- **Node.js 20.9 o más nuevo** (`node --version`).
- Una cuenta gratis en [Supabase](https://supabase.com).
- Una cuenta de Google para crear las credenciales de login en [Google Cloud](https://console.cloud.google.com).
- Para el deploy: una cuenta en [Vercel](https://vercel.com) y el código subido a GitHub.

> 💡 En Windows, conviene trabajar **fuera de OneDrive** (por ejemplo en `C:\Users\<vos>\dev`): OneDrive intenta sincronizar los miles de archivos de `node_modules` y traba todo.

## 2. Crear el proyecto en Supabase

1. Entrá a [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Nombre: `lo-mejor-de-parana`. **Región: South America (São Paulo)**, que es la más cercana.
3. Guardá la contraseña de la base en un lugar seguro.
4. Cuando termine de crearse, andá a **Project Settings → API Keys** y anotá:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key** (`sb_publishable_...`)
   - **Secret key** (`sb_secret_...`) ⚠️ esta no se comparte nunca

   Si tu proyecto muestra las claves viejas (*legacy*), usá la `anon` como publicable y la `service_role` como secreta.

## 3. Crear las tablas (migraciones) y cargar los datos de ejemplo

Las migraciones están en `supabase/migrations/` y **se corren en orden**:

| Archivo | Qué hace |
|---|---|
| `20261203000100_esquema.sql` | Tablas, índices, vistas de ranking y triggers |
| `20261203000200_votos_y_antifraude.sql` | Función de votación, rate limit, conteo en vivo y alertas |
| `20261203000300_rls.sql` | Políticas de Row Level Security |
| `20261203000400_storage.sql` | Buckets de fotos y sus permisos |

### Opción A: desde el panel (lo más fácil)

1. En Supabase, abrí **SQL Editor → New query**.
2. Pegá el contenido de cada migración, **en orden**, y tocá **Run** en cada una.
3. Pegá y corré `supabase/seed.sql`: crea las secciones, las 12 categorías, la temporada 2027 y lugares de **EJEMPLO** ficticios.
4. *(Opcional)* Corré `supabase/seed_demo_votos.sql` para ver los rankings con números de prueba (solo afecta a los lugares de ejemplo).

### Opción B: con la CLI de Supabase

```powershell
npx supabase login
npx supabase link --project-ref <id-del-proyecto>
npx supabase db push
```

Después corré `supabase/seed.sql` desde el SQL Editor (en un proyecto en la nube, `db push` no lo ejecuta).

## 4. Configurar el login con Google

### 4.1 En Google Cloud

1. Entrá a [console.cloud.google.com](https://console.cloud.google.com) y creá un proyecto (por ejemplo "Lo Mejor de Paraná").
2. Andá a **APIs & Services → OAuth consent screen** (en la consola nueva se llama **Google Auth Platform**):
   - **Branding:** nombre de la app "Lo Mejor de Paraná", email de soporte, logo (opcional) y el link a la política de privacidad (`https://tu-dominio/privacidad`).
   - **Audience:** tipo **External**. Mientras esté en modo *Testing*, solo pueden entrar las cuentas que agregues como testers. Para el lanzamiento, tocá **Publish app**.
   - **Data access:** alcanza con los scopes básicos `openid`, `email` y `profile`.
3. Andá a **Clients → Create client** (u **OAuth client ID**):
   - Tipo: **Web application**.
   - **Authorized JavaScript origins:** `http://localhost:3000` y tu dominio de producción (`https://tu-dominio.com.ar`).
   - **Authorized redirect URIs:** `https://<id-del-proyecto>.supabase.co/auth/v1/callback` (lo copiás desde Supabase, en el paso siguiente).
4. Copiá el **Client ID** y el **Client secret**.

### 4.2 En Supabase

1. **Authentication → Sign In / Providers → Google:** activalo y pegá el Client ID y el Client secret. Desde ahí también podés copiar la *Callback URL* para Google.
2. **Authentication → URL Configuration:**
   - **Site URL:** tu dominio de producción (en local, `http://localhost:3000`).
   - **Redirect URLs:** agregá
     - `http://localhost:3000/**`
     - `https://tu-dominio.com.ar/**`
     - *(opcional, para las previews de Vercel)* `https://*-<tu-equipo>.vercel.app/**`

## 5. Correr el proyecto en local

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Abrí `.env.local` y completá las variables (las explica el mismo archivo). Para `IP_HASH_SALT`, generá una cadena al azar:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Y arrancá:

```powershell
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000) y probá **Iniciar sesión** con tu cuenta de Google. Si después de elegir la cuenta volvés a la web con tu avatar arriba a la derecha, Supabase y el login están bien conectados.

> Hasta la Fase 2, las pantallas de rankings, mapa y cuenta muestran **datos de demostración** (ver [Fases](#11-fases)). El login sí es real.

Para ver cómo queda en el celular, usá las herramientas de desarrollo del navegador (modo dispositivo) o entrá desde el celular a `http://<ip-de-tu-pc>:3000` estando en la misma red wifi.

Otros comandos útiles:

```powershell
npm run lint
```

```powershell
npm run build
```

## 6. Hacerse admin

Los admins se definen por email en la variable de servidor `ADMIN_EMAILS` (separados por comas, en `.env.local` y en Vercel). Al iniciar sesión:

- si tu email (confirmado) está en la lista, quedás **admin**;
- si eras admin y tu email ya no está, volvés a **usuario**.

Si `ADMIN_EMAILS` está vacía no se toca ningún rol y se puede asignar a mano en el SQL Editor:

```sql
update public.perfiles
set rol = 'admin'
where id = (select id from auth.users where email = 'tu-email@gmail.com');
```

Nadie puede darse rol admin desde la web: un trigger lo impide (solo el servidor, un admin o el SQL Editor pueden cambiarlo). El panel está en `/admin`.

### 6.1 Desarrollo con Supabase local (Docker)

```powershell
npx supabase start      # la primera vez descarga las imágenes (tarda)
npx supabase db reset   # aplica las migraciones + seed.sql + seed_demo_votos.sql
npx supabase status     # muestra las claves locales para .env.local
```

En `.env.local` usá `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, la *Publishable* y la *Secret* que muestra `status`, y `HABILITAR_INGRESO_DEV=true`. Con `npm run dev`, `/ingresar` muestra un **ingreso de desarrollo** por email (sin Google) para probar como persona común o como admin (los emails de `ADMIN_EMAILS` quedan admin). Ese ingreso no existe con `next start` ni contra una base en la nube.

Para el login con Google en local: cargá `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` en `supabase/.env` (no se versiona), poné `"enabled": true` en `auth.external.google` de `supabase/config.jsonc` y reiniciá (`npx supabase stop` y `start`). Redirect URI en Google Cloud: `http://127.0.0.1:54321/auth/v1/callback`.

## 7. Deploy en Vercel

1. Subí el código a un repositorio de GitHub.
2. En [vercel.com/new](https://vercel.com/new), importá el repositorio (Vercel detecta Next.js solo).
3. En **Environment Variables**, cargá las mismas variables que en `.env.local`, con `NEXT_PUBLIC_SITE_URL` apuntando a tu dominio real.
4. **Deploy**.
5. Cuando tengas el dominio final:
   - Agregalo en Supabase (**Site URL** y **Redirect URLs**).
   - Agregalo en Google Cloud (**Authorized JavaScript origins**).
6. *(Recomendado)* En Vercel → **Settings → Functions**, elegí la región **São Paulo (gru1)**, cerca de la base de Supabase.

> ⚠️ `SUPABASE_SECRET_KEY` e `IP_HASH_SALT` son secretas: nunca las pongas con el prefijo `NEXT_PUBLIC_` ni las subas al repo (`.env.local` ya está en `.gitignore`).

## 8. Cómo está armado

```
lo-mejor-de-parana/
├─ supabase/
│  ├─ migrations/          # SQL: tablas, votación, RLS, storage
│  ├─ seed.sql             # categorías reales + lugares de EJEMPLO
│  └─ seed_demo_votos.sql  # (opcional) conteos de prueba
├─ src/
│  ├─ app/                 # páginas y rutas (App Router)
│  │  ├─ auth/callback/    # vuelta del login con Google
│  │  ├─ auth/salir/       # cerrar sesión
│  │  ├─ ingresar/         # página de ingreso
│  │  ├─ categorias/       # todas las categorías, con filtros
│  │  ├─ ranking/[slug]/   # ranking de una categoría + votación
│  │  ├─ lugar/[slug]/     # perfil de un lugar
│  │  ├─ mapa/             # mapa con buscador y filtros
│  │  ├─ proponer/         # formulario para proponer un lugar
│  │  ├─ mi-cuenta/        # panel de la persona (votos, propuestas, fotos)
│  │  ├─ sobre/            # sobre el proyecto
│  │  ├─ diseno/           # sistema de diseño y prototipo del admin (interno)
│  │  └─ privacidad/
│  ├─ components/
│  │  ├─ ui/               # botones, etiquetas, medallas, modal, toast, íconos…
│  │  ├─ ilustraciones/    # ilustraciones vectoriales (SVG) y su paleta
│  │  ├─ layout/           # encabezado, barra del celular, pie, logo
│  │  ├─ auth/ mapa/ lugares/
│  ├─ lib/
│  │  ├─ supabase/         # clientes: navegador, servidor, público, admin
│  │  ├─ datos/            # lecturas cacheadas de la base
│  │  ├─ demo/datos.ts     # DATOS FICTICIOS de la etapa de diseño (se va en la Fase 5)
│  │  ├─ auth.ts           # quién está logueado y qué puede hacer
│  │  └─ tipos.ts          # tipos del dominio
│  └─ proxy.ts             # refresca la sesión (en Next 16 reemplaza al middleware)
└─ .env.example
```

### Decisiones importantes

- **Todo es un "lugar".** Un mirador entra en «Mejor atardecer» igual que una pizzería en «Pizza». La foto de portada del inicio es la del lugar ganador de la categoría marcada como `es_portada`.
- **Un lugar puede estar en varios rankings** (tabla `lugar_categorias`).
- **Los votos solo se escriben desde el servidor** (una Server Action → función `emitir_voto`). Así nadie puede saltearse el rate limit ni el hash de IP llamando a Supabase directamente.
- **Ranking en vivo sin exponer votos:** `votos` es privada; un trigger mantiene `conteo_votos`, que es pública y escucha Supabase Realtime.
- **Cache Components:** las lecturas públicas (categorías, rankings) usan `"use cache"` con un cliente sin sesión, así la web aguanta picos de tráfico de un video viral. Lo que depende de la sesión (el menú de la cuenta, por ejemplo) va dentro de `<Suspense>`.
- **Nombres en español** en tablas, columnas y código.

### Tablas

| Tabla | Para qué |
|---|---|
| `perfiles` | Nombre, avatar y rol (`usuario` / `admin`) de cada cuenta |
| `secciones` | Comida, Paisajes, Lugares, Salidas |
| `categorias` | Cada ranking. `activa`, `destacada` y `es_portada` se manejan desde el admin |
| `temporadas` | "2027", etc. Solo una activa a la vez |
| `lugares` | Los lugares, con estado de moderación y la marca `es_ejemplo` |
| `lugar_categorias` | En qué rankings participa cada lugar |
| `fotos` | Fotos subidas, con estado de moderación |
| `votos` | Un voto por persona, categoría y temporada (restricción `UNIQUE`) |
| `votos_historial` | Cada voto y cambio de voto, para auditoría |
| `conteo_votos` | Totales públicos por lugar (alimentan el ranking en vivo) |
| `alertas_votos` | Votos sospechosos para revisar |
| `ajustes_antifraude` | Umbrales del rate limit y las alertas, editables sin tocar código |
| `limites_tasa` | Contadores del rate limit |

Vistas: `ranking` (puesto de cada lugar por categoría y temporada) y `totales_categoria`.

## 9. Anti-fraude

- **Un voto por persona, categoría y temporada:** restricción `UNIQUE (usuario_id, categoria_id, temporada_id)` en la base. Se puede cambiar el voto, no duplicarlo.
- **Rate limiting** en Postgres: por cuenta y por IP, dentro de la misma transacción del voto.
- **IP con hash:** se guarda `SHA-256(IP + IP_HASH_SALT)`, nunca la IP. Sin la sal, las IPv4 se podrían adivinar por fuerza bruta.
- **Alertas automáticas:**
  - *Pico:* muchos votos para un mismo lugar en pocos minutos.
  - *IP repetida:* muchas cuentas distintas votando desde la misma IP.

  Desde el admin se pueden **anular** esos votos: dejan de contar, pero no se borran.
- **RLS:** cada persona solo crea y ve sus propias propuestas, fotos y votos.

Los umbrales están en la tabla `ajustes_antifraude`. Los valores por IP son altos a propósito: en Argentina muchas personas comparten IP (las telefónicas usan CGNAT, y lo mismo pasa con el wifi de una facultad o un bar). Ajustalos según lo que veas en las alertas.

> Ningún sistema impide del todo que alguien cree varias cuentas de Google. Lo que hacemos es detectar los patrones raros y permitir anular esos votos.

## 10. Antes de lanzar

- [ ] Borrar los lugares de ejemplo: `select public.borrar_datos_ejemplo();` en el SQL Editor.
- [ ] Cargar los lugares reales desde el panel admin.
- [ ] Publicar la app en Google Cloud (salir del modo *Testing*).
- [ ] Revisar el texto de `/privacidad` (idealmente con alguien que sepa de la Ley 25.326).
- [ ] Revisar las fechas de la temporada en `temporadas`.

## 11. Fases

| | Fase | Estado |
|---|---|---|
| 1 | Estructura, base de datos y login con Google | ✅ Terminada |
| — | Diseño de todas las pantallas (con datos de demostración) | ✅ Terminada |
| 2 | Categorías, rankings en vivo y votación | ⏳ Próxima |
| 3 | Perfil de lugar y mapa real | ⏳ |
| 4 | Propuestas, subida de fotos, Mi cuenta y panel admin | ⏳ |
| 5 | Imágenes para historias de Instagram y pulido final | ⏳ |

Cada fase se cierra cuando pasan `npm run build` y `npm run lint` y se prueba en el navegador (escritorio y celular).

### Fase 1 — Estructura, base de datos y login ✅

**Qué hace:** deja el proyecto andando con la base completa y el ingreso con Google.

**Qué se agregó:**
- Proyecto Next.js 16 + Tailwind 4 + clientes de Supabase (`src/lib/supabase/`).
- Las 4 migraciones: tablas, función de votación con anti-fraude, RLS y Storage.
- `seed.sql` con secciones, 12 categorías, temporada 2027 y lugares de ejemplo.
- Login con Google (`/ingresar`, `/auth/callback`, `/auth/salir`) y `proxy.ts`, que refresca la sesión y protege `/admin`.

**Qué tenés que hacer vos:** los pasos 2 a 5 de este README (crear Supabase, correr migraciones y seed, configurar Google y completar `.env.local`).

### Etapa de diseño ✅

**Qué hace:** todas las pantallas con su diseño final, navegables, en escritorio y celular. **No guarda nada:** usa datos ficticios.

**Qué se agregó:**
- Sistema visual: colores, tipografías (Nunito + DM Sans), íconos, ilustraciones vectoriales propias y componentes con todos sus estados. Se puede ver en `/diseno`.
- Pantallas: Inicio, Categorías, Ranking (podio, lista y votación simulada), Perfil de lugar, Mapa ilustrado, Iniciar sesión, Proponer un lugar, Mi cuenta, Sobre el proyecto, 404 y el prototipo del admin en `/diseno/admin`.
- Datos de demostración en `src/lib/demo/datos.ts`. Están marcados en pantalla: avisos amarillos de "Vista de diseño", fotos con la etiqueta "Foto de ejemplo" y lugares que se llaman "… Ejemplo".

**Qué es demo y qué es real hoy:**

| Pantalla | Hoy |
|---|---|
| Iniciar sesión, menú de la cuenta, cerrar sesión | Real (Supabase) |
| Inicio, Categorías, Ranking, Lugar, Mapa | Demo |
| Votar | Simulado: el voto queda en la pantalla y se pierde al recargar |
| Proponer, Mi cuenta, Admin | Demo: no se guarda nada |

### Fase 2 — Categorías, rankings en vivo y votación

**Qué hace:** los rankings muestran datos reales de la base y el botón **Votar** registra el voto de verdad.

**Qué se agrega:**
- **Lecturas reales** en `src/lib/datos/` (con `"use cache"`): secciones y categorías, el ranking de cada categoría (vista `ranking`) y los totales (`totales_categoria`). Reemplazan a `src/lib/demo/datos.ts` en Inicio, Categorías y Ranking.
- **Votar con una Server Action**, que:
  1. Verifica que haya sesión.
  2. Calcula el hash de la IP con `IP_HASH_SALT`.
  3. Llama a `emitir_voto()` con el cliente admin (`SUPABASE_SECRET_KEY`): la función solo se puede ejecutar con esa clave.
  4. Traduce el resultado a un mensaje: voto nuevo, voto cambiado, límite alcanzado, temporada cerrada, categoría inactiva o lugar inválido.
- **Tu voto actual** en cada ranking ("Todavía no votaste" / "Ya votaste por X"), leído dentro de `<Suspense>` porque depende de la sesión.
- **Conteos en vivo** con Supabase Realtime sobre `conteo_votos`: los números cambian sin recargar.
- La pestaña **Mis votos** de Mi cuenta con tus votos reales; sin sesión, te manda a `/ingresar`.
- Se sacan de esas pantallas el selector "Ver como" y los avisos de demo.

**Qué tenés que tener listo vos:**
- [ ] Proyecto de Supabase creado, con las 4 migraciones y `seed.sql` corridos (pasos 2 y 3).
- [ ] *(Opcional)* `seed_demo_votos.sql`, para ver los rankings con números desde el primer día.
- [ ] Login con Google configurado (paso 4).
- [ ] `.env.local` completo, **incluidas** `SUPABASE_SECRET_KEY` e `IP_HASH_SALT`: sin ellas no se puede votar.
- [ ] Revisar las fechas de la temporada 2027 en la tabla `temporadas` (`inicia_en` / `termina_en`).

**Cómo se prueba:** votar en un ranking, recargar y ver que sigue tu voto. Cambiarlo. Abrir el mismo ranking en otra ventana y ver que el número cambia solo. Votar muchas veces seguidas y ver el mensaje de límite.

### Fase 3 — Perfil de lugar y mapa real

**Qué hace:** cada lugar tiene su página con datos reales y el mapa pasa a ser el de OpenStreetMap con los lugares en su ubicación verdadera.

**Qué se agrega:**
- **Perfil real** (`/lugar/[slug]`): datos del lugar (solo los aprobados), en qué rankings está y en qué puesto, y sus fotos aprobadas desde el bucket `fotos` con `next/image`. La "Foto de ejemplo" queda solo para lugares sin fotos.
- **Mapa real:**
  - Se instalan `leaflet` y `react-leaflet`, con el mapa cargado solo en el navegador.
  - Se reemplaza la capa ilustrada (`MapaParana`) por los mosaicos de OpenStreetMap.
  - Los marcadores, el buscador, los filtros y las tarjetas que ya están diseñados se mantienen igual.
- **Botones que hoy no hacen nada:**
  - "Cómo llegar" abre la ruta en Google Maps.
  - "Compartir" usa el menú de compartir del celular y, en la computadora, copia el link.
  - Instagram y WhatsApp abren el perfil o el chat del lugar.

**Qué tenés que tener listo vos:**
- [ ] Las **coordenadas** (`lat` / `lng`) de cada lugar real. Se sacan de Google Maps: clic derecho sobre el lugar y se copian los dos números.
- [ ] Revisar `direccion`, `instagram` (usuario sin @) y `whatsapp` (solo números, con código de país: `549343…`) de cada lugar.
- [ ] *(Si esperás mucho tráfico)* Una cuenta en un proveedor de mosaicos con plan gratis (por ejemplo MapTiler o Stadia Maps) y su clave en `.env.local`. Los servidores públicos de OpenStreetMap no se pueden usar para tráfico alto.

**Cómo se prueba:** abrir un lugar desde un ranking. En el mapa, tocar un marcador y ver su tarjeta. Filtrar, buscar y abrir "Cómo llegar" desde el celular.

### Fase 4 — Propuestas, fotos, Mi cuenta y panel admin

**Qué hace:** la gente puede proponer lugares y subir fotos, y vos (admin) los aprobás o rechazás desde la web.

**Qué se agrega:**
- **Proponer un lugar**, con una Server Action que:
  - Guarda el lugar como `pendiente`, con sus categorías.
  - Usa el límite de pendientes por persona, que ya está en la base.
  - Acepta una foto opcional.
- **Subida de fotos:**
  1. La foto se achica y se convierte a WebP en el navegador (máximo 2 MB).
  2. Se sube al bucket privado `fotos-pendientes/{tu-id}/`.
  3. Cuando el admin la aprueba, pasa al bucket público `fotos`.
- **Mi cuenta completa**, con las pestañas Mis lugares (con estado y motivo de rechazo), Mis fotos y Actividad (desde `votos_historial`).
- **Panel admin en `/admin`**: el diseño de `/diseno/admin` con datos reales.
  - **Resumen:** votos, personas y pendientes.
  - **Lugares y fotos pendientes:** aprobar, o rechazar con motivo (`motivo_rechazo`).
  - **Categorías:** activar u ocultar, marcar como `destacada` o `es_portada`.
  - **Temporadas:** fechas y cierre.
  - **Votos sospechosos:** marcar como normal o anular con `anular_votos_alerta()`.
- Se borra el prototipo `/diseno/admin`.

**Qué tenés que tener listo vos:**
- [ ] Hacerte admin (paso 6).
- [ ] Decidir el texto de las reglas para fotos (por ejemplo: que sean propias, sin caras de terceros, sin publicidad) y para proponer lugares.
- [ ] *(Opcional)* Revisar los umbrales de `ajustes_antifraude` y los límites de pendientes.

**Cómo se prueba:**
1. Con una cuenta común, proponer un lugar con foto.
2. Con la cuenta admin, aprobarlo y ver que aparece en su ranking.
3. Rechazar otro y ver el motivo en Mi cuenta de la otra persona.

### Fase 5 — Historias de Instagram y pulido final

**Qué hace:** cada ranking se puede compartir como imagen lista para historias, y la web queda lista para lanzar.

**Qué se agrega:**
- **Imagen para historias** (1080 × 1920) generada con `next/og`. Lleva la ilustración, el top 3 con medallas, el logo y @litorallabs.
- **Botón "Compartir en historias":** en el celular abre el menú de compartir con la imagen; en la computadora, la descarga.
- **Vista previa de los links** (Open Graph) para WhatsApp e Instagram: título, ilustración y ganador de cada ranking.
- **SEO y app:** `sitemap.ts`, `robots.ts`, íconos con el pin de la marca y `manifest` (se puede "agregar a inicio" en el celular).
- **Revisión final:** accesibilidad (teclado, lectores de pantalla, contraste), velocidad (Lighthouse en celular) y estados de carga (`loading.tsx`).
- **Limpieza:** se borran `src/lib/demo/`, los avisos de demo y la página `/diseno` (o se deja solo para admins).

**Qué tenés que tener listo vos:**
- [ ] El dominio final, configurado en Vercel, Supabase y Google (paso 7).
- [ ] Fotos reales de los lugares, propias o con permiso de quien las sacó.
- [ ] Revisar todos los textos de la web y la página `/privacidad`.
- [ ] Completar la lista de [Antes de lanzar](#10-antes-de-lanzar).

---

Hecho con 🧉 por [Litoral Labs](https://www.instagram.com/litorallabs/).
