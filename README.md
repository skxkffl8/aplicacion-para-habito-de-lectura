# aplicacion-para-habito-de-lectura

- `/`: app «Mi hábito de lectura».
- `/recetas/`: web «Mis recetas». Se añaden pegando un link o un texto, o escribiéndolas a mano, y se clasifican por categorías.

Las dos guardan los datos en la misma cuenta de Firebase (`firestore.rules`) o, sin sesión, en el navegador.
Para copiar una receta desde un link, `/recetas/` usa servicios públicos de lectura (codetabs, allorigins y jina), que reciben la dirección de esa página. La lista está en `recetas/importar.js`.
