# TugSync - GPC TUGS

Aplicacion para programar y monitorear maniobras de remolcadores con roles:

- `admin`
- `capitan`
- `oficina`
- `operario`

## Stack aplicado

- Next.js 16 + React 19.2.4
- Tailwind CSS 3.4.1
- Lucide React 0.563.0
- date-fns 4.1.0 y moment 2.30.1
- react-big-calendar 1.19.4
- Firebase 12.8.0 (Auth, Firestore, Storage)
- i18next 25.8.4 (configuracion base ES/EN)
- PostCSS + Autoprefixer

## Arquitectura Hexagonal

La estructura principal se encuentra en `src/`:

- `src/domain`: entidades y contratos de repositorio
- `src/application`: casos de uso
- `src/infrastructure`: Firebase, repositorios concretos, servicios (Excel/notificaciones)
- `src/presentation`: componentes y vistas por rol
- `src/shared`: constantes e i18n

## Flujo funcional

1. Login en `/`
2. Autenticacion por Firebase
3. Lectura de rol desde `users/{uid}` en Firestore
4. Redireccion a `/dashboard` con vista por rol:
	- Admin: calendario, crear/editar/eliminar maniobras, asignar capitan, exportar Excel
	- Capitan: maniobras del dia, iniciar/finalizar maniobra
	- Oficina: calendario completo y estado en tiempo real
	- Operario: ver maniobras, crear pedidos de materiales y consultar historial

## Variables de entorno

Copia `.env.example` a `.env.local` y completa:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## Ejecutar

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
