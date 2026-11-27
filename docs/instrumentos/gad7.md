# GAD-7 · Escala del Trastorno de Ansiedad Generalizada

| Dato | Valor |
|---|---|
| Qué mide | Síntomas de ansiedad durante las últimas 2 semanas |
| Ítems | 7 (ver `backend/src/services/escalas.js`, objeto `GAD7`) |
| Opciones de respuesta | 0 "Nunca" · 1 "Varios días" · 2 "Más de la mitad de los días" · 3 "Casi todos los días" |
| Rango | 0 a 21 |
| Punto de corte en IUHN | **10 o más**: ansiedad probable |
| Banda leve | **5 a 9** (bandas publicadas por Spitzer et al., 2006) |
| Población de validación en México | 1,543 adultos de la encuesta ENCOVID-19 (Gaitán-Rossi et al., 2021) |
| Desempeño en la validación mexicana | Por confirmar con la fuente (el README y el protocolo solo reportan que es confiable y válido) |

## Ítems (instrucción: "Durante las últimas 2 semanas, ¿con qué frecuencia ha sentido molestias por los siguientes problemas?")

1. Sentirse nervioso(a), ansioso(a) o con los nervios de punta
2. No poder dejar de preocuparse o no poder controlar la preocupación
3. Preocuparse demasiado por diferentes cosas
4. Dificultad para relajarse
5. Estar tan inquieto(a) que es difícil permanecer sentado(a) tranquilamente
6. Molestarse o ponerse irritable fácilmente
7. Sentir miedo como si algo terrible fuera a pasar

## Por qué estos cortes

El corte de 10 es el recomendado por los autores de la escala (Spitzer et al., 2006) y el usado en la estimación de prevalencia en México (Gaitán-Rossi et al., 2021). La banda de 5 a 9 se usa solo para mostrar el nivel orientativo "Síntomas leves".

## Referencias

- Gaitán-Rossi, P., Pérez-Hernández, V., Vilar-Compte, M., & Teruel-Belismelis, G. (2021). Prevalencia mensual de trastorno de ansiedad generalizada durante la pandemia por Covid-19 en México. *Salud Pública de México, 63*(4), 478–485. https://doi.org/10.21149/12257
- Spitzer, R. L., Kroenke, K., Williams, J. B. W., & Löwe, B. (2006). A brief measure for assessing generalized anxiety disorder: The GAD-7. *Archives of Internal Medicine, 166*(10), 1092–1097. https://doi.org/10.1001/archinte.166.10.1092
