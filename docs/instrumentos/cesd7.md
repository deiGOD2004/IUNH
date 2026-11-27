# CESD-7 · Escala de Depresión del Centro de Estudios Epidemiológicos, versión breve

| Dato | Valor |
|---|---|
| Qué mide | Síntomas depresivos durante la última semana |
| Ítems | 7 (ver `backend/src/services/escalas.js`, objeto `CESD7`) |
| Opciones de respuesta | 0 "Rara vez o nunca (menos de un día)" · 1 "Pocas veces o alguna vez (1-2 días)" · 2 "Un número de veces considerable (3-4 días)" · 3 "Todo el tiempo o la mayoría del tiempo (5-7 días)" |
| Ítem inverso | El 6 ("…disfrutó de la vida?") se califica como 3 − respuesta |
| Rango | 0 a 21 |
| Punto de corte en IUHN | **9 o más**: síntomas depresivos clínicamente significativos |
| Población de validación | Adultos mexicanos de 20 años o más de la ENSANUT 2012 |
| Desempeño reportado | Sensibilidad 90.2 % y especificidad 86 % frente a la CIE-10 |

## Ítems (instrucción: "Durante la última semana, ¿con qué frecuencia…")

1. …sentía como si no pudiera quitarse de encima la tristeza?
2. …le costaba concentrarse en lo que estaba haciendo?
3. …se sintió deprimido(a)?
4. …le parecía que todo lo que hacía era un esfuerzo?
5. …no durmió bien?
6. …disfrutó de la vida? *(inverso)*
7. …se sintió triste?

> Los textos se cotejan contra la versión publicada antes del piloto. El equipo no crea ni modifica instrumentos clínicos.

## Por qué este corte

Es el punto de corte validado para adultos mexicanos por Salinas-Rodríguez et al. (2013). IUHN lo aplica sin cambios y no lo traduce en un diagnóstico: solo decide el nivel orientativo (ver [pee.md](pee.md)).

## Referencia

Salinas-Rodríguez, A., Manrique-Espinoza, B., Acosta-Castillo, I., Téllez-Rojo, M. M., Franco-Núñez, A., Gutiérrez-Robledo, L. M., & Sosa-Ortiz, A. L. (2013). Validation of a cutoff for the Depression Scale of the Center for Epidemiologic Studies, Brief Version (CESD-7). *Salud Pública de México, 55*(3), 267–274. https://doi.org/10.21149/spm.v55i3.7209
