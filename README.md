# El Respiro

Abrí `index.html` en un navegador moderno. El sitio funciona como carpeta estática. Conservá juntos sus archivos y carpetas al moverlo. La maqueta utiliza WebGL 2 y sus recursos vienen incluidos.

## Recorrido

- La portada sigue el tiempo del video con el scroll, en ambos sentidos, hasta el corte a la maqueta. El botón Maqueta 3D en el encabezado lleva directamente a ese punto.
- La maqueta tiene modos Caminar y Volar. Se mira arrastrando la escena. WASD, las flechas y los botones en pantalla permiten moverse. E y Q cambian la altura en vuelo. Escape devuelve el foco al botón que abrió el recorrido.
- Las diez señales de la maqueta se proyectan sobre el modelo. Al acercarse a una zona aparece su nombre y un enlace a su galería. El selector lleva directamente a cada punto.
- La maqueta usa geometría de `3D/El Respiro - Maqueta de camaras.blend`. El terreno se simplificó para la web y algunas señales de usos comerciales se colocaron en ubicaciones orientativas dentro de volúmenes compartidos. Si WebGL no está disponible, se puede seguir con las galerías y el plano maestro.
- El verde de marca en la introducción y el naranja en el plano provienen de las variantes de `Logo.png`. Las diez galerías tienen un clip por zona, y las de mayor altura pueden cambiar sus renders con el avance del scroll.
- El plano ofrece ocho marcadores y un selector sincronizado que se puede usar con teclado o en pantallas táctiles. El plano conceptual completo también se puede abrir como imagen.
- El vuelo 3D es una previsualización de la maqueta. El video se carga al abrir el reproductor.

## Referencias de diseño y código

| Referencia | Qué se observó | Cómo se aplicó |
| --- | --- | --- |
| [Supermetall](https://supermetall.com/) | Portada cinematográfica, tipografía de gran escala y recorrido por edificios. La página carga Drupal, jQuery y módulos para la portada, edificios, filtros y animaciones. La apertura directa de los módulos no estuvo disponible durante la revisión. | La vista aérea y el titular establecen el carácter desde la primera pantalla. El recorrido sigue lugares del proyecto. |
| [Likova](https://likova.center/) | El script público `landing.js` usa carruseles sincronizados, manejo táctil y carga diferida de escenas WebGL. La interfaz permite elegir lugares en un plano. | Los marcadores, el selector y la ficha del lugar comparten un estado. El plano se basa en una imagen optimizada. |
| [Sobha Privy Collection](https://sobha-privy-collection.com/) | El script público `landing.js` coordina animaciones tipográficas, carruseles móviles y marcadores de mapa. La portada usa video para dar continuidad visual al relato. | La tipografía, el contraste y la aparición de imágenes marcan el ritmo. El visitante inicia el vuelo cuando quiere verlo. |

## Marca y edición

El logo y los tonos magenta y azul provienen de los materiales de El Respiro. El sitio utiliza los archivos Styrene A de `Logo & Typo`, con Baskerville o Times New Roman en titulares y Courier New en etiquetas. Circular XX Mono y Reckless Light, citadas en la guía, no estaban en la carpeta de tipografías entregada.

`index.html` contiene la estructura y los textos de las galerías. `site.js` controla el plano y el reproductor de clips. `recorrido.js` coordina el video de portada, la maqueta y las galerías. `recorrido.css` define las capas, las alturas y la paleta. Los clips de cada zona se cargan al abrir el reproductor. Con movimiento reducido, la portada muestra una imagen fija y las galerías se pueden recorrer con sus botones.

Para editar cámaras o materiales, modificá `src/maqueta.js`. Los controles y las coordenadas de las diez señales están en `src/navegacion.js`. Desde `src`, ejecutá `npm ci` y `npm run build` para regenerar el archivo que utiliza el navegador. El exportador `src/export-maqueta.py` acepta la ruta de salida después de `--` al ejecutarse con Blender en segundo plano y con la maqueta original abierta. La salida web es `media/maqueta-data.js`.
