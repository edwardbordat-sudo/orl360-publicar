# orl360-publicar

Paquete **compilado** de ORL 360 Clinic (Windows x64, .NET 10, framework-dependent) para desplegar en MonsterASP.NET.

- No contiene código fuente ni claves. La configuración sensible va en variables de entorno del panel (`Orl360__...`).
- El código fuente está en otro repositorio privado.
- No editar a mano: cada versión se genera desde el código y se sube aquí.
- Fase 8: configurar `Orl360__FilesPath` con una carpeta persistente FUERA del sitio publicado (adjuntos y PDF de consentimientos). Sin ella, las cargas se rechazan.
