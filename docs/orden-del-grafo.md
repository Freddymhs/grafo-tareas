# Orden del grafo — cómo se arma una pestaña

Para quien edite el grafo, persona o IA. Se aplica a «Mis máquinas»; «Mis proyectos» sigue estas reglas cuando se valide.
Los datos se editan por la API; no se toca código.

## La prueba

Abrir una pestaña después de años y contestar, solo con los nodos y sus conexiones:

1. De qué se encarga el aparato.
2. Qué no hace.
3. Qué comparte con otros.
4. De qué otro depende.

Si algo exige leer un texto largo, falta una conexión o un nodo.

## Estructura de una pestaña

- Una pestaña es un aparato. Se crea otra solo si es otro aparato o si ya hay unos 60 nodos.
- La raíz es un nodo MAQUINA con el hardware y el sistema («Mac mini M1», «iPhone 12 mini»). No repite el nombre de la pestaña.
- De la raíz cuelgan familias (FAMILIA, naranja) y de ellas las hojas. Una familia nace cuando hay más de tres hojas con algo en común.
- Lo que sirve a varias máquinas vive una sola vez, en Perfiles (qué le toca a cada máquina). Las demás pestañas lo enlazan.

## Nodos

- Título corto, sin el nombre del padre ni de la pestaña: «tools», no «tools · biblioteca».
- Un título que suena a tarea («postular a un trabajo») se cambia por el nombre del comando («/deep:run · del aviso a la entrevista»).
- La explicación va en `descripcion`; `resumen` queda para una línea.
- Un nodo dice qué es, no cómo está hoy: incidentes, «abierto el…» y próximos pasos viven en el expediente o en el `.md`, y el nodo solo apunta a él.
- El tipo dice qué es: WEB (se abre en el navegador), API (la usa otro programa), MCP (lo usa Claude), BOT, DATOS, SERVICIO, HERRAMIENTA (un comando), PERFIL, MAQUINA, FAMILIA.
- Cada MCP lleva dos familias: `tools` y `skills`.
- Un RAG o una API no es un MCP: se dibujan separados y el MCP depende de la API.

## Conexiones

- PERTENECE_A: un solo padre por nodo. Es el árbol.
- DEPENDE_DE: lo que necesita para funcionar. Es lo que responde «de qué otro depende».
- SE_RELACIONA_CON: lo que comparte o usa sin depender de ello.
- No poner DEPENDE_DE hacia un ancestro: ya lo dice PERTENECE_A.
- Entre pestañas solo van conexiones que existen de verdad (un script que lee el otro equipo, una app que llama al servidor). El visor las muestra como nodos atenuados con su pestaña entre paréntesis (el espacio solo se escribe si es otro). Cada una suma un nodo y una línea larga: ThinkPad y Mac Mini ya son densos, así que se quita la que no aporta.

## Antes de borrar o mover

- Leer qué es: descripción, conexiones y de dónde viene. Si no se puede saber qué es, se deja y se anota.
- Duplicado: pasar al que queda lo útil del otro y borrar el otro solo si no tiene conexiones.
- Respaldar el espacio (nodos y conexiones) antes de una tanda de cambios.

## Trampas de la API

- `PATCH /nodos/:id` no cambia el `tipo`: se crea el nodo nuevo, se mueven las conexiones y se borra el viejo.
- Mover un nodo a otra pestaña: `PATCH` con `proyectoId`.
- `DELETE` sin cuerpo no lleva `Content-Type`; con él responde 400.
- Crear una pestaña: `POST /espacios/:id/proyectos`.
- Un nodo movido de pestaña conserva sus posiciones de la anterior y puede quedar fuera de pantalla: se reubica con `PUT /nodos/posiciones` (`{posiciones:[{id,x,y,z}]}`) o se recalcula la pestaña abriendo el visor con `&reordenar`.

## Revisión final

Contar y listar: nodos sin padre (salvo raíces y Perfiles), nodos con más de un padre, nodos sin descripción y raíces por pestaña. Imprimir también cuántos nodos se miraron.
