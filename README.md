# Carlos Quevedo

Portfolio personal presentado como una habitación 3D interactiva a pantalla completa con un objeto
3D rotativo protagónico por sección:

- **Sobre mí**: notebook plateada abierta con la marca `CQ` en la tapa, rotable 360°.
- **Skills**: cubo de Rubik 3D interactivo con lista de competencias técnicas.
- **Servicios**: mochila táctica negra MOLLE rotable 360° con los servicios técnicos ofrecidos.
- **Contacto**: smartphone 3D interactivo con accesos a LinkedIn y al formulario de contacto por email.

La página usa módulos ES y Three.js desde un import map, por lo que debe servirse por HTTP o HTTPS.

## Desarrollo local

Desde la raíz del proyecto:

```sh
python3 -m http.server 8000
```

Abrí `http://localhost:8000`. El service worker se registra en localhost y en el dominio publicado.
