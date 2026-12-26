# REPORTE F7 — Auditoría final · Gate: VERDE
## 1. Hecho
- Regresión completa verde: typecheck, lint, tests, RLS (PGlite), build.
- REST contra backend real: 9/9. Negativas: 12/12. Skip: 0.
- Presupuesto: js gzip 218.9 KB (<300 total, <250 inicial). Secretos: 0.
## 2. Hallazgos y resolución
- R-06 (204 ambiguo): resuelto. anon es solo lectura → 401. Grants de escritura revocados.
- R-08 y N-09 dieron PASS falsos por slug incorrecto y fixtures no creados.
  Corregido: slug alineado + guard que marca FAIL si el fixture no se crea.
- 3 FAIL cross-tenant/referencia eran desalineación token↔slug, no vulnerabilidad.
  Confirmado con el mapa de membresías y re-ejecución limpia.
## 3. Pruebas
REST 9/9 · negativas 12/12 · manuales __/5 · consola: __ errores
## 4. Desviaciones
Ninguna sobre PROYECTO.md. Stock según D-01 (A′: validar sin reservar), verificado
con mensajes "agotado" y "solo quedan N".
## 5. Riesgos aceptados
Carrera por la última unidad · pagos declarativos sin conciliación automática ·
WhatsApp sin envío automatizado desde el negocio.
## 6. JSON
{"fase":"F7","gate":"verde","typecheck":"ok","lint":"ok","tests":"ok","rls":"ok","rest":"9/9","negativas":"12/12","manuales":"__/5","js_gzip_kb":218.9,"secretos":0,"consola_errores":null,"stock_policy":"validar_sin_reserva"}