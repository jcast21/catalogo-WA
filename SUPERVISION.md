# SUPERVISION.md — Protocolo de trabajo y supervisión

## Roles
- Qwen Code: ejecuta UNA fase por sesión. No decide alcance.
- Jimmy: aprueba comandos, copia el reporte al supervisor.
- Supervisor externo (ChatGPT): audita el reporte y autoriza la fase siguiente.

## Ciclo obligatorio de cada fase
1. Leer SOLO: QWEN.md, PROYECTO.md, SUPERVISION.md y el reporte de la fase anterior.
2. Publicar PLAN corto (≤15 líneas): qué harás, archivos que tocarás, pruebas que correrás.
3. Ejecutar el alcance exacto de la fase. Prohibido refactorizar fuera de alcance.
4. Escribir/actualizar pruebas de lo implementado (no se cierra fase sin pruebas nuevas).
5. Correr `node scripts/verify.mjs F#`. Si sale ROJO, corregir y repetir (máx. 2 intentos).
6. Escribir `docs/reportes/REPORTE-F#.md` con la plantilla de abajo.
7. Commit con Conventional Commits. NO push, NO deploy sin autorización de Jimmy.
8. DETENERSE y esperar aprobación. Prohibido encadenar fases.

## Ahorro de tokens (obligatorio)
- NUNCA pegar archivos completos en el chat. Solo rutas + `git diff --stat`.
- Fragmentos de código en el chat: máximo 20 líneas, y solo si hay error.
- Logs completos a `docs/logs/`, no al chat.
- Reporte final ≤ 60 líneas. Si algo es largo, va a un archivo del repo.
- Una sesión por fase. Al abrir sesión nueva, reconstruir contexto leyendo los 4 archivos
  del paso 1 (no re-leer todo el repo).

## Puertas de calidad (gate) — todas en verde para cerrar
typecheck · lint (0 warnings) · tests unitarios · tests RLS cross-tenant · build ·
js gzip total < 300 KB (chunk inicial < 250 KB) · 0 secretos detectados ·
0 errores en consola del navegador durante el recorrido de la fase ·
migraciones idempotentes (aplicables dos veces sin error).

## Escalación (cuándo parar y pedir ayuda humana)
Tras 2 intentos fallidos sobre el MISMO error, o si aparece cualquiera de estos casos:
- Se requiere un servicio de pago o una tarjeta.
- Hay que cambiar el modelo de datos o una política RLS ya aprobada.
- Una migración podría borrar datos.
- El error no se reproduce de forma estable.
Entonces: escribir entrada en `docs/ERRORES.md` con la plantilla, dejar el repo en estado
compilable (o revertir con git), y DETENERSE. No improvisar soluciones creativas.

## Plantilla de reporte (docs/reportes/REPORTE-F#.md)
# REPORTE F# — <nombre>
Commit: <hash corto> · Fecha: <ISO> · Gate: VERDE/ROJO
## 1. Hecho (máx. 8 bullets, verificables)
## 2. Archivos tocados (salida de `git diff --stat HEAD~1`, sin código)
## 3. Pruebas: unitarias X/Y · RLS X/Y · negativas X/Y (nombres de los casos)
## 4. Salida de verify (últimas 10 líneas literales)
## 5. Desviaciones respecto a PROYECTO.md (o "ninguna")
## 6. Riesgos y deuda técnica (máx. 5, con impacto)
## 7. Decisiones que necesito del supervisor (máx. 3, cerradas sí/no)
## 8. Próxima fase: alcance propuesto en 3 bullets
## 9. Bloque JSON (una sola línea, ver contrato)

## Contrato JSON del reporte
{"fase":"F1","commit":"abc1234","gate":"verde","typecheck":"ok","lint":"ok",
"tests":"14/14","rls":"6/6","negativas":"4/4","js_gzip_kb":187,"secretos":0,
"desvios":[],"riesgos":[],"bloqueos":[],"preguntas":[]}

## Plantilla de docs/ERRORES.md
### E-<n> · F# · <fecha>
Síntoma (1 línea) · Reproducción exacta (pasos) · Error literal (≤20 líneas)
Hipótesis de causa raíz · Intento 1 y resultado · Intento 2 y resultado
Archivos implicados (rutas) · Log completo: docs/logs/... · Qué necesito del supervisor