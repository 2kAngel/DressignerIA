# DressignerIA — Estado del Proyecto y Contexto

**Última actualización:** 2026-12-09

## Objetivo del Proyecto
Laboratorio 3D de diseño de moda y patronaje 2D→3D (estilo CLO 3D) pensado inicialmente para diseñadores/estudiantes de moda (iPad y Web/Escritorio) y escalable a probador virtual para tiendas, con distribución objetivo en **App Store (iOS/iPadOS)** mediante **Capacitor** y alojamiento en **GitHub**.

---

## Fases Completadas

### Fase 1 — Base, Visor 3D y Maniquí Paramétrico
- Stack: `React 19` + `TypeScript` + `Three.js` + `Zustand` + `Vite`.
- Maniquí paramétrico en escala real (`1 unidad = 1 metro`) con selector **Mujer / Hombre**, tallas `XS`–`XL` independientes y sliders de altura, pecho, cintura, cadera y hombros ([createParametricMannequin.ts](src/three/createParametricMannequin.ts)).
- Importador de avatares `.glb` y `.obj` con auto-escalado y centrado ([loadCustomAvatar.ts](src/three/loadCustomAvatar.ts)).

### Fase 2 — Editor de Patrones 2D y Triangulación 2D→3D
- Mesa de patronaje 2D interactiva en `cm` ([PatternCanvas2D.tsx](src/components/PatternCanvas2D.tsx)): presets (`Camiseta`, `Chaleco`, `Vestido`, `Falda`), mover puntos/piezas, añadir/eliminar puntos, crear costuras (`Coser`) y cotas de medida en `cm`.
- Triangulación Delaunay (`delaunator`) con puntos interiores y envoltura cilíndrica ([triangulatePattern.ts](src/three/triangulatePattern.ts)).

### Fase 3 — Motor Físico XPBD
- Simulación física en tiempo real ([xpbdCloth.ts](src/physics/xpbdCloth.ts)): estiramiento, flexión según tela, costuras con emparejamiento automático de orientación, gravedad progresiva y colisión analítica con fricción corporal ([mannequinCollider.ts](src/physics/mannequinCollider.ts)).

### Fase 4 — Telas PBR Locales, Estampados y Exportación
- Generación procedural local de texturas `map` y micro-relieve `bumpMap` para Algodón, Denim, Seda, Lino y Punto, más estampados (`Liso`, `Rayas`, `Cuadros`, `Lunares`, `Chevron`, `Ondas`) ([proceduralFabric.ts](src/three/proceduralFabric.ts)).
- Exportación de patrones 2D a escala real en `.svg` y prenda 3D en `.glb` ([exporters.ts](src/export/exporters.ts)).

### QA y Verificación
- **Tests automatizados (`npm.cmd test`):** **84 / 84** en verde (`tests/run-tests.mjs`).
- **Typecheck (`npm.cmd run typecheck`) y Build (`npm.cmd run build`):** sin errores.
- **Prueba en vivo con navegador:** verificada sin errores de consola/WebGL sobre `Camiseta`, `Chaleco`, `Vestido` y `Falda`, con correcciones CSS aplicadas en [studio.css](src/styles/studio.css).

---

## Próxima Sesión (Pendiente)
1. **Fase 5 — GitHub + Capacitor iOS/iPadOS (App Store):**
   - Inicializar repositorio Git y subir a GitHub.
   - Configurar `@capacitor/core`, `@capacitor/cli` y `@capacitor/ios` + workflow de GitHub Actions (macOS) para compilar iOS/TestFlight.
2. **Mejoras opcionales comentadas antes de cerrar el laboratorio:**
   - Estampado **Personalizado** (mini-lienzo tipo Paint + subida de imagen `.png`/`.jpg`/`.svg`).
   - Avisos de piezas sueltas sin costuras o diferencia grande de medidas antes de simular.

---

## Comandos Útiles
- `npm.cmd run dev` — Levantar servidor local (`http://localhost:5173/`)
- `npm.cmd test` — Ejecutar los 84 tests automatizados
- `npm.cmd run typecheck` — Comprobar tipos TypeScript
- `npm.cmd run build` — Compilar producción en `dist/`
