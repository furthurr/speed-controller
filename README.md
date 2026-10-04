# Speed Controller — Velocidad multimedia

Extensión de Chrome (Manifest V3) que aumenta o disminuye la velocidad de
cualquier **video o audio HTML5** que se reproduzca en el navegador, mediante
**atajos de teclado** o un **panel emergente** (clic en el icono).

## Vista previa

![Panel emergente de Speed Controller mostrando la velocidad actual y los botones de control sobre un video](ejemplo.png)

En la captura, el **panel** de la extensión está abierto sobre un video. Muestra
la **velocidad actual** y los controles: los botones **−** / **+** / **Reset** y
los accesos rápidos (`0.5×`, `1×`, `1.5×`, `2×`, `3×`). El mismo valor se puede
ajustar con los atajos de teclado `D` / `S` / `R`, y panel y teclado se mantienen
sincronizados.

## Panel (clic en el icono)

Al pulsar el icono de la extensión se abre un panel que muestra la **velocidad
actual** y permite controlarla con botones:

- **−** ralentiza (−0.25) · **+** acelera (+0.25) · **Reset** vuelve a `1×`.
- Botones de acceso rápido: `0.5×`, `1×`, `1.5×`, `2×`, `3×`.
- Se mantiene sincronizado: si cambias la velocidad con el teclado, el panel se
  actualiza al instante (y viceversa).

## Atajos

| Tecla | Acción                       |
| :---: | ---------------------------- |
|  `D`  | Acelerar (+0.25)             |
|  `S`  | Ralentizar (−0.25)           |
|  `R`  | Restablecer a `1×`           |

- Rango: **0.25× a 4×** (en pasos de 0.25).
- Al cambiar la velocidad aparece un **aviso breve** en pantalla (ej. `1.75×`)
  que se desvanece solo.
- Los atajos se **ignoran mientras escribes** en cajas de texto, áreas de texto
  o campos editables, para no interferir.
- La última velocidad se **recuerda de forma global** y se reaplica
  automáticamente a los videos nuevos (incluida la navegación interna de
  YouTube y demás SPAs).

## Instalación (modo desarrollador)

1. Abre `chrome://extensions`.
2. Activa el **Modo de desarrollador** (interruptor arriba a la derecha).
3. Clic en **Cargar descomprimida** y selecciona la carpeta `speed-controller/`.
4. Abre cualquier video (p. ej. YouTube) y prueba `D` / `S` / `R`.

> Tras editar el código, vuelve a `chrome://extensions` y pulsa **Recargar** en
> la tarjeta de la extensión.

## Estructura

```
speed-controller/
├─ manifest.json     Configuración (Manifest V3)
├─ content.js        Lógica: detección de medios, atajos, persistencia, observer
├─ content.css       Estilos del aviso en pantalla
├─ popup.html        Panel emergente (UI del icono)
├─ popup.css         Estilos del panel
├─ popup.js          Lógica del panel (botones + sincronización)
└─ icons/            Iconos 16 / 48 / 128 px
```

## Cómo funciona

- Un *content script* se inyecta en todas las páginas y frames (`<all_urls>`,
  `all_frames`). Localiza los `<video>`/`<audio>` (incluido Shadow DOM) y ajusta
  su propiedad `playbackRate`.
- Un `MutationObserver` y un rescaneo periódico detectan medios que aparecen
  más tarde y les aplican la velocidad guardada.
- La velocidad se guarda en `chrome.storage.local` y se sincroniza entre
  pestañas y frames. El panel del icono lee/escribe ese mismo valor, por lo que
  el content script reacciona y lo aplica a los videos automáticamente.

## Limitaciones conocidas

- **Spotify Web y otros reproductores con DRM (EME / Widevine)** suelen
  **bloquear** el cambio de `playbackRate`; puede no funcionar ahí. La **app de
  escritorio de Spotify** no es accesible para ninguna extensión de navegador.
- **Videos embebidos en iframes de otro origen** (p. ej. un YouTube incrustado
  en un blog): la velocidad guardada **sí** se aplica sola, pero para usar los
  atajos primero debes **hacer clic sobre el video** (el teclado va al frame
  enfocado).
- Medios dentro de Shadow DOM cerrado o contextos muy restringidos pueden no
  detectarse en todos los casos.

## Personalización rápida

Las teclas y los límites están al inicio de `content.js`:

```js
const MIN_SPEED = 0.25;
const MAX_SPEED = 4;
const STEP = 0.25;
const KEYS = { increase: "d", decrease: "s", reset: "r" };
```

## Autor

<a href="https://furthurr.github.io/" target="_blank" rel="noopener noreferrer">Pedro G. V. @furthurr</a>

- **GitHub:** https://github.com/furthurr
- **Email:** pedrogvas@gmail.com

## Licencia

MIT
