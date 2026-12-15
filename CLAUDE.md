# Demo Paraná Elige — instrucciones del proyecto (Litoral Labs)

Repo: `Mates-Labs/demo-parana-elige` (Next.js + Supabase). Reglas heredadas del workspace Litoral Labs (`C:\Users\pedro\.gemini\antigravity\scratch\litoral-labs\CLAUDE.md`).
Leer también `AGENTS.md` (reglas de Next.js de esta versión: consultar `node_modules/next/dist/docs/` antes de codear).
También rige la guía cinemática global: `~/.claude/web-design-cinematico.md`.
Los subagentes del pipeline están en `~/.claude/agents/` (y en `.claude/agents/` si el proyecto los trae).

# ⚠️ Orden del repo (obligatorio — prohibido ensuciar la raíz)
- Respetar la estructura existente: código en `src/`, estáticos en `public/`, base de datos y migraciones en `supabase/`, utilidades de build/assets en `scripts/` (ej. `scripts/procesar-fotos.mjs` para fotos `.webp`).
- **Nunca** crear archivos sueltos en la raíz (salvo configs que el stack exija). Notas, scratch y salidas temporales fuera del repo.
- Secretos solo en `.env.local` (no versionado); documentar variables nuevas en `.env.example`.

# ⚠️ Identidad de marca Paraná Elige (obligatorio)
- Paraná Elige tiene brand propio. La fuente de verdad es el código de este repo (`src/`, tokens/estilos globales, `public/`): leerlo antes de diseñar. Nunca inventar paleta, tipografía ni logo, ni importar la identidad de Litoral Labs.
- Si aparece "Literal Labs" en algún crédito o copy, es un error: se corrige a **Litoral Labs**.

# ⚠️ MÁXIMA PRIORIDAD — Pipeline multi-agente Litoral Labs (obligatorio)
Cada vez que el usuario pida construir, modificar o mejorar una web o sistema, la sesión principal actúa como orquestadora y ejecuta con la herramienta Agent estos 4 subagentes (definidos en `~/.claude/agents/`) en secuencia estricta. No se saltea ningún paso y la tarea no se da por terminada hasta completar el ciclo.

1. **`backend-specialist`**: backend, base de datos (Firestore / D1), APIs (Workers / Next API Routes), webhooks, auth, env vars y seguridad. Gate: todo compila, hay manejo de errores y los contratos de datos están documentados en su HANDOFF. Si la tarea no toca backend, responde "SIN CAMBIOS DE BACKEND" con los contratos existentes.
2. **`frontend-specialist`**: UI, dirección de arte, animaciones, scroll y micro-interacciones sobre esos contratos, aplicando TODAS las skills de diseño de la sección siguiente. Gate: build sin errores y HANDOFF con cómo levantarlo.
3. **`demanding-client-qa`**: QA en el navegador real a 1440x900 y 390x844 (estética, UX móvil, funcionalidad, consola). Devuelve `APROBADO FINAL` o `RECHAZADO` con la lista exacta de correcciones.
   - **Bucle de rechazo:** si rechaza, la sesión principal reenvía cada punto a `frontend-specialist` y/o `backend-specialist` (pegando la lista textual en el prompt), y después vuelve a llamar a `demanding-client-qa`. Se repite hasta el `APROBADO FINAL`. Nunca se avanza al deploy con un rechazo abierto.
4. **`devops-deployer`**: solo con `APROBADO FINAL`. Build + lint + escaneo de secretos, commit limpio, push a GitHub (Mates-Labs) y deploy (Cloudflare Pages/Workers, Vexy Host o Vercel), y verifica que la URL de producción responde. En repos con GitHub Flow (los creados desde `litoral-project-template` o cuyo `AGENTS.md` prohíbe push a `main`) pushea una rama, abre el Pull Request y el deploy queda para después del merge humano. Pedir este pipeline cuenta como autorización para commitear, pushear y desplegar ese trabajo; si el destino o el repo no están claros, preguntar.

Reglas de orquestación:
- Cada subagente arranca sin contexto: en su prompt va el pedido del usuario, la ruta del proyecto y el HANDOFF completo del paso anterior.
- La sesión principal no escribe el código de un paso por su cuenta: delega en el agente que corresponde.
- Al usuario se le muestra el avance por paso (lista de tareas) y, al final, un resumen: qué hizo cada agente, cuántas rondas de QA hubo, la URL de producción y el commit.
- Solo se saltea el pipeline si el usuario lo pide explícitamente (por ejemplo "sin pipeline", "solo una pregunta", "no despliegues").

# ⚠️ MÁXIMA PRIORIDAD — Skills de diseño obligatorias en toda tarea visual ("High Taste & Vibe")
Aplica a CUALQUIER tarea que cree o modifique una interfaz: web, landing, componente, dashboard, panel, artifact o UI de app.

**1. Antes de escribir una sola línea de UI, invocar (Skill tool) las skills que correspondan, en este orden:**
- Dirección de arte y buen gusto: `frontend-design:frontend-design` (siempre), `website-design:web-design-system` / `website-design:landing-page` (webs y landings), `design-superpowers:creative` y `design-superpowers:design` (si está instalado), `superdesign:superdesign` (para explorar variantes), `artifact-design` (si es un artifact).
- Anti-AI slop: `slop-patterns:check-ui` (si está instalado) sobre el código generado antes de entregar.
- Animación, micro-interacciones y scroll: `audit-suite:emil-design-engineering`, `audit-suite:web-animation-design`, `audit-suite:make-interfaces-feel-better`, `audit-suite:web-design-guidelines` (si está instalado); `animatedwebs:animatedwebs-*` para heroes/fondos WebGL/video; `smooth-ux:smooth-ux` en apps React/Next.
- Revisión final obligatoria: `ui-design-review:ui-review` → `ui-design-review:ui-polish` (y `website-design:web-review` en webs), mirando el render real en mobile y desktop.
- Si una skill de la lista no está instalada, seguir con las demás; no es excusa para bajar el estándar.

**2. Estándar de calidad — prohibido entregar diseño genérico tipo plantilla de IA:**
- Dirección de arte intencional: un concepto visual ligado al rubro/marca, decidido y escrito antes de codear.
- Tipografía con carácter: fuentes elegidas a propósito (nada de Inter/Roboto/system por defecto), escala dramática, contraste fuerte de pesos y tamaños, jerarquía clara.
- Color con criterio: paleta propia con acento definido. Prohibidos los degradados violeta/azul genéricos, el glassmorphism sin motivo y los fondos "AI gradient".
- Layout con ritmo: nada de grillas de 3 tarjetas idénticas con ícono + título + texto, ni hero centrado + subtítulo + 2 botones por defecto. Usar asimetría, escala, superposición, espacio negativo.
- Movimiento con física: springs (Motion/Framer Motion) o easings custom de GSAP, nunca `ease` lineal genérico; micro-interacciones en hover/press/focus; scroll suave (Lenis) y animaciones atadas al scroll (GSAP ScrollTrigger / scroll-driven animations CSS); reveals escalonados; respetar `prefers-reduced-motion`.
- Profundidad y textura: grano, sombras con capas, luz, 3D/shaders o video cuando el concepto lo pida.
- Acabado de estudio: estados vacíos, de carga y de error diseñados; responsive real; accesibilidad (contraste, foco visible, semántica).
- Antes de entregar, verificar en el navegador (screenshot mobile + desktop) y corregir lo que se vea genérico.
