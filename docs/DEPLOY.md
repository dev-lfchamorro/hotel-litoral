# Ramas y despliegues

```
feature-HL-*  ──PR──▶  develop  ──PR──▶  qa  ──PR──▶  prd  ──▶  hotellitoral.com.br
                       (default)                       (deploy automático por FTP)
```

| Rama | Para qué | Qué corre en GitHub Actions |
|---|---|---|
| `feature-HL-*` | trabajo diario | CI al abrir PR |
| `develop` | integración (rama por defecto) | CI en cada push |
| `qa` | validación antes de producción | CI en cada push |
| `prd` | producción | **Deploy prd**: build → (migraciones Supabase) → FTP → smoke test |

`qa` y `prd` están protegidas: solo aceptan cambios por PR con el check `ci / build` en verde.

## Flujo para publicar

1. PR de tu feature a `develop` → merge.
2. PR `develop → qa` → merge → validar.
3. PR `qa → prd` → merge → **se despliega solo**. También se puede relanzar desde
   *Actions → Deploy prd → Run workflow*.

Los tres ambientes usan el **mismo proyecto Supabase (producción)**: lo que se pruebe en
develop/qa toca datos reales.

## Workflows

- `.github/workflows/build.yml` — reusable: `npm ci`, typecheck, genera `.env` desde variables y `npm run build`.
- `.github/workflows/ci.yml` — PRs a develop/qa/prd y pushes a develop/qa.
- `.github/workflows/deploy-prd.yml` — push a `prd` o manual.

## Configuración en GitHub (Settings → Secrets and variables → Actions)

**Variables del repositorio** (públicas, van dentro del bundle del sitio):

| Variable | Valor |
|---|---|
| `REACT_APP_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `REACT_APP_API_URL` | `https://<ref>.supabase.co/rest/v1` |
| `REACT_APP_SUPABASE_CLIENT_ANON_KEY` | anon key del proyecto |
| `REACT_APP_GM_EMBED` | URL del embed de Google Maps |
| `REACT_APP_EMAIL_SENDER_ENABLED` | `false` (o `true` si se despliega la Edge Function) |

**Environment `production`** (solo la rama `prd` puede usarlo):

| Tipo | Nombre | Valor |
|---|---|---|
| secret | `FTP_SERVER` | `ftp.hotellitoral.com.br` |
| secret | `FTP_USERNAME` | usuario FTP de UOL Host |
| secret | `FTP_PASSWORD` | contraseña FTP de UOL Host |
| variable | `FTP_SERVER_DIR` | carpeta pública en el FTP, terminada en `/` (ej. `/public_html/`) |
| variable | `SUPABASE_PROJECT_REF` | ref del proyecto Supabase |
| variable | `SUPABASE_MIGRATIONS` | `true` para aplicar `supabase/migrations` antes de cada deploy |
| secret | `SUPABASE_ACCESS_TOKEN` | token personal de Supabase (Account → Access Tokens) |
| secret | `SUPABASE_DB_PASSWORD` | contraseña de la base (Project Settings → Database) |

Para cargar un secret sin pegarlo en ningún lado:

```bash
gh secret set FTP_PASSWORD --env production   # pide el valor de forma oculta
```

## Notas

- **FTP sin cifrar**: el servidor de UOL no implementa FTPS (`AUTH TLS` → 504), así que la
  contraseña viaja en texto plano. Usar una cuenta FTP dedicada al deploy, limitada a la carpeta
  del sitio, y rotarla si hay sospecha.
- El action de FTP guarda `.ftp-deploy-sync-state.json` en el servidor y solo sube/borra archivos
  que él mismo publicó: el `.htaccess` del hosting (reescritura del SPA) no se toca.
- Migraciones: deben ser idempotentes o nuevas; `supabase db push` registra las aplicadas en
  `supabase_migrations.schema_migrations`.
