# Nodo · Gestor de tareas con heap y AVL

Proyecto de **Diseño y Análisis de Algoritmos (ADA)**. Nodo administra tareas pendientes mediante dos estructuras implementadas en JavaScript: un **montículo binario máximo** determina la siguiente tarea y un **árbol AVL** permite buscar cada tarea por su identificador.

La aplicación tiene interfaz gráfica, operaciones de creación, búsqueda, edición y finalización, visualizaciones de las estructuras reales y pruebas automatizadas. El código de las estructuras está separado de la interfaz para facilitar su revisión y sustentación.

## 1. Ejecución

### Opción A: abrir la versión portable

Abrir **`Nodo.html`** con doble clic en un navegador actualizado. Esta versión contiene el HTML, los estilos y el JavaScript necesarios en un único archivo y no necesita instalar Node ni iniciar un servidor para utilizarla.

`Nodo.html` se genera a partir del mismo código de `src/`; no contiene una implementación independiente de los algoritmos. Para modificar el proyecto, editar las fuentes y regenerar el archivo como se explica más abajo.

### Opción B: trabajar con el código fuente

Requisitos: **Node.js 22 o superior**, npm y un navegador actualizado. El proyecto tiene **cero dependencias externas**: no hace falta ejecutar `npm install`.

1. Extraer o descargar la carpeta completa del proyecto.
2. Abrir una terminal dentro de `nodo-ada`, donde está `package.json`.
3. Iniciar el servidor local:

```bash
npm start
```

4. Abrir [http://127.0.0.1:4173](http://127.0.0.1:4173).

La terminal muestra la dirección de ejecución. Para detener el servidor, presionar `Ctrl+C`. `npm run dev` es un alias del mismo comando.

**`index.html` es la entrada modular y necesita el servidor local.** Abrir ese archivo por doble clic puede bloquear las importaciones de módulos del navegador. Para la apertura directa se entrega `Nodo.html`. Esta diferencia corresponde al funcionamiento de los [módulos JavaScript en la web, documentado por MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web).

### Comandos del proyecto

| Comando | Resultado |
|---|---|
| `npm start` | Sirve la aplicación modular en el equipo local |
| `npm test` | Ejecuta los archivos de pruebas de `tests/` |
| `npm run benchmark` | Mide búsquedas y escribe `resultados/benchmark.json` |
| `npm run portable` | Genera o actualiza `Nodo.html` desde las fuentes |

Después de editar el código, ejecutar las pruebas y luego `npm run portable` para que el archivo portable incorpore los cambios.

## 2. Uso de la aplicación

### Vista Tareas

- **Agregar:** escribir la descripción, elegir prioridad y vencimiento, y asignar una categoría. El sistema genera un ID automáticamente; en una sesión nueva empieza en **101**.
- **Buscar por ID:** escribir el identificador exacto. La consulta se resuelve con el AVL y permite distinguir una tarea encontrada de un ID inexistente.
- **Consultar la próxima:** la tarjeta de siguiente tarea muestra la raíz del heap sin eliminarla.
- **Completar siguiente:** extrae la tarea de mayor prioridad del heap y elimina su ID del AVL.
- **Editar:** carga la tarea en el mismo formulario y permite cambiar descripción, prioridad, fecha y categoría. Elegir **Guardar cambios** para aplicar la edición o **Cancelar edición** para cerrarla. El identificador permanece fijo.
- **Completar una tarea concreta:** permite retirar una tarea aunque no sea la raíz del heap. Sale de ambas estructuras.

La lista de pendientes se obtiene mediante un recorrido **inorden del AVL** y se presenta por ID. Su orden no representa el orden de atención por prioridad. Una tarea completada deja de estar entre las tareas pendientes; esta versión no mantiene un historial de completadas.

### Vista Estructuras

Muestra el heap y el AVL a partir de instantáneas del estado real. Permite relacionar lo que se hizo en la interfaz con los cambios en sus nodos.

- En el **heap**, un padre tiene precedencia sobre sus hijos según la regla de prioridad. El arreglo que lo representa no está completamente ordenado.
- En el **AVL**, las claves menores están a la izquierda y las mayores a la derecha. La altura de un nodo vacío es `0`; la de una hoja es `1`.
- El **factor de equilibrio** se calcula como `altura izquierda - altura derecha`. Un AVL válido conserva este valor entre `-1` y `1`.
- Las métricas de operación registran comparaciones e intercambios del heap, y comparaciones, rotaciones y nodos visitados del AVL.

Una comparación AVL significa contrastar una clave con la del nodo visitado; no cuenta por separado cada operador `===` o `<` de JavaScript. El recorrido para localizar el sucesor durante una eliminación puede visitar nodos sin comparar el ID buscado con ellos. Una rotación doble cuenta como dos rotaciones simples.

Los gráficos muestran hasta **31 nodos** para mantener la lectura; las estructuras conservan todas las tareas y la tabla permite consultarlas. La representación textual del recorrido inorden muestra hasta **60 IDs** con un aviso del total. Estos límites afectan la representación, no la búsqueda ni el contenido de las estructuras. Al buscar, la ruta se resalta en turquesa y la tarea encontrada en ámbar; el resaltado permanece al cambiar de vista y se limpia cuando cambian los datos.

### Ejemplos y reinicio

El selector de ejemplos permite cargar tareas de productividad o uno de los cuatro casos de rotación AVL. Los casos usan estas secuencias:

| Caso | IDs insertados | Corrección necesaria |
|---|---|---|
| LL | `30, 20, 10` | Giro a la derecha |
| RR | `10, 20, 30` | Giro a la izquierda |
| LR | `30, 10, 20` | Giro izquierdo en el hijo y derecho en la raíz |
| RL | `10, 30, 20` | Giro derecho en el hijo y luego izquierdo en la raíz |

En los cuatro ejemplos, el AVL final tiene raíz `20`, hijo izquierdo `10` e hijo derecho `30`. Las fechas de ejemplo se calculan a partir del día local del equipo al cargarlas. El orden de prioridad sigue siendo independiente del orden por ID.

**Vaciar tareas** solicita confirmación antes de retirar las tareas. Para un caso de demostración, elegirlo en el selector y pulsar **Cargar ejemplo**. Si ya hay tareas, el diálogo **Reemplazar tareas** pide confirmar antes de sustituirlas.

### Datos locales

La aplicación funciona sin autenticación y administra datos locales del navegador. Cuando `localStorage` está disponible, guarda las tareas y los contadores para recuperarlos al abrirla de nuevo en el mismo contexto. Si el navegador impide guardar, muestra un aviso y permite seguir trabajando en memoria; en ese caso, cerrar o recargar puede perder los cambios.

El almacenamiento de la versión portable depende del comportamiento del navegador con archivos locales. Abrir otra copia del archivo, cambiar de navegador o usar otra dirección del servidor no implica compartir los datos. No hay sincronización entre equipos ni un servidor de cuentas o de base de datos.

## 3. Modelo de tarea y validaciones

| Campo | Regla |
|---|---|
| `id` | Entero seguro positivo, único entre las tareas activas e inmutable |
| `descripcion` | Texto no vacío, sin espacios exteriores, de hasta 240 caracteres |
| `prioridad` | `1`: baja; `2`: media; `3`: alta |
| `vencimiento` | Fecha civil válida en formato `YYYY-MM-DD` |
| `categoria` | Texto de hasta 60 caracteres; predeterminado `General` |
| `secuencia` | Contador interno de llegada para resolver empates |
| `heapIndex` | Posición actual dentro del heap; `-1` cuando se retira |

La fecha se valida como día de calendario, incluidos los años bisiestos. Una cadena con formato correcto como `2026-02-30` también se rechaza porque ese día no existe. Los vencimientos se mantienen como fechas civiles, sin convertirlos a instantes UTC que puedan cambiar el día al mostrarlos.

Los IDs automáticos avanzan con el contador y no se reutilizan por el solo hecho de completar una tarea. Los ejemplos pueden asignar IDs explícitos y actualizan el contador. `secuencia` y `heapIndex` son detalles internos, no campos editables.

### Regla de prioridad

El comparador aplica, en este orden:

1. **Mayor prioridad:** alta antes de media y media antes de baja.
2. **Vencimiento más próximo**, si ambas tienen la misma prioridad.
3. **Llegada más antigua**, si también coincide el vencimiento.

Por tanto, una tarea de prioridad alta precede a una media aunque la media venza antes. La fecha desempata dentro de una misma prioridad; no cambia automáticamente la prioridad elegida. Editar una tarea conserva su secuencia original.

El enunciado exige priorizar las tareas, pero no fija cómo resolver todos los empates. Los criterios de fecha y llegada son decisiones documentadas de esta implementación.

## 4. Arquitectura y consistencia

| Componente | Responsabilidad |
|---|---|
| `MaxHeap` | Inserción, consulta de raíz, extracción, retirada por índice y reparación de prioridad |
| `AVLTree` | Inserción, búsqueda y eliminación por ID; alturas y reequilibrio |
| `TaskManager` | Validaciones, coordinación de ambas estructuras y preparación de datos para la interfaz |
| Interfaz | Formulario, mensajes, listado y representación visual del estado |

Cada tarea se crea **una sola vez**. El heap y el AVL conservan referencias a ese mismo objeto, de modo que editar su descripción no produce dos versiones diferentes de la tarea. La interfaz recibe copias para presentación y solicita las modificaciones a `TaskManager`.

### Función de `heapIndex`

El arreglo del heap permite acceder directamente a una posición, pero buscar un ID recorriéndolo tendría costo lineal. Para completar una tarea concreta, el coordinador:

1. Busca su ID en el AVL.
2. Lee el `heapIndex` del objeto encontrado.
3. Retira esa posición del heap, colocando el último elemento en su lugar y reparando el orden hacia arriba o hacia abajo.
4. Elimina el ID del AVL y reequilibra sus ancestros.

Cada intercambio del heap actualiza los índices de las dos tareas involucradas. Así no hace falta una segunda búsqueda lineal ni un diccionario para sustituir al AVL.

### Eliminación AVL con dos hijos

Cuando un nodo tiene dos hijos, se utiliza su sucesor inorden. Se mueve al nodo la **referencia de la tarea sucesora**, sin cambiar el `id` de ningún objeto compartido con el heap. El método devuelve la tarea del ID solicitado para eliminar, no la del sucesor. Esta distinción conserva las claves correctas en las dos estructuras.

### Invariantes

Después de cada operación válida deben cumplirse las siguientes condiciones:

- Heap y AVL contienen el mismo conjunto de IDs activos, sin duplicados.
- `heap.items[i].heapIndex` coincide con `i`.
- Ningún hijo del heap tiene mayor precedencia que su padre.
- El recorrido inorden del AVL produce IDs estrictamente crecientes.
- Las alturas AVL son correctas y todos sus factores de equilibrio están entre `-1` y `1`.
- Una tarea completada ha salido de ambas estructuras.

Al editar prioridad o vencimiento se repara el heap. El AVL mantiene su organización porque el ID no cambia. Las solicitudes inválidas se rechazan antes de realizar la modificación solicitada. Al recuperar datos guardados se reconstruye una instancia nueva y se acepta únicamente si el contenido es válido y consistente.

## 5. Complejidades

Para `n` tareas pendientes y campos de tamaño acotado:

| Operación | Costo del núcleo algorítmico |
|---|---:|
| Agregar en heap y AVL | `O(log n)` |
| Buscar por ID | `O(log n)` |
| Consultar la próxima tarea sin extraer | `O(1)` |
| Completar la próxima tarea en ambas estructuras | `O(log n)` |
| Completar una tarea por ID | `O(log n)` |
| Editar una tarea y reparar el heap si corresponde | `O(log n)` |
| Listar todas las tareas por ID | `O(n)` |
| Copiar el estado de ambas estructuras | `O(n)` |
| Preparar y serializar todas las tareas para guardarlas | `O(n)` |
| Reconstruir `n` tareas mediante inserciones sucesivas | `O(n log n)` |
| Espacio ocupado por las estructuras | `O(n)` |

Las operaciones sobre dos estructuras suman sus costos: `O(log n) + O(log n)` sigue siendo `O(log n)`.

**Estas cotas no describen por sí solas el costo de un clic completo.** Recorrer y representar todos los datos cuesta `O(n)` en trabajo de generación de la interfaz; el navegador añade sus costos de disposición y pintura. Guardar el estado completo también recorre `n` tareas, y la escritura efectiva depende del navegador. El benchmark del núcleo se separa de esos trabajos para no confundir el costo del AVL con el de actualizar la pantalla o persistir datos.

## 6. Pruebas y medición

### Pruebas automatizadas

```bash
npm test
```

Se utiliza el ejecutor integrado [`node:test`](https://nodejs.org/api/test.html) y aserciones de Node, sin instalar un framework externo. La consola informa cuántas pruebas se ejecutaron y cuáles aprobaron o fallaron; esa salida corresponde a la ejecución realizada en el equipo.

Los casos cubren:

- Orden de extracción por prioridad, fecha y secuencia.
- Heap vacío, un elemento, retirada arbitraria y reparación en ambas direcciones.
- Índices coherentes después de intercambios y retiradas.
- Las cuatro rotaciones AVL y eliminaciones con cero, uno o dos hijos.
- Búsquedas exitosas y fallidas, y rechazo de identificadores duplicados.
- Conservación del objeto compartido y de las claves durante la eliminación AVL.
- Consistencia del coordinador, validaciones, edición, finalización y recuperación del estado.
- Operaciones mixtas para comprobar invariantes después de cada cambio.

### Verificación de esta entrega

El 10 de diciembre de 2026 se ejecutaron **40 pruebas automatizadas: 40 aprobadas y 0 fallos**, con Node.js **24.22.3**. Se incluye una prueba de regresión para que el paquete portable espere a que exista el documento antes de iniciar la interfaz.

Se comprobaron en Chrome la creación de tareas, prioridad y desempate por fecha, edición, búsqueda existente e inexistente, finalización por ID y de la siguiente tarea, recuperación después de recargar, carga de ejemplos, visualización de estructuras y conteo de dos giros en el caso LR. También se comprobó el arranque y una operación de creación en la versión portable cargada en el navegador. Las comprobaciones visuales se hicieron en escritorio; no equivalen a una prueba en todos los navegadores o dispositivos.

El benchmark incluido usa 128, 1.024, 8.192 y 32.768 tareas; sus alturas fueron 8, 11, 14 y 16. Los máximos de comparaciones de las búsquedas medidas coincidieron con esas alturas. Las mediciones originales, el método, la versión del runtime y los tiempos están en `resultados/benchmark.json`.

### Benchmark reproducible

```bash
npm run benchmark
```

El script ejecuta mediciones reales de búsquedas para tamaños crecientes y escribe sus resultados en **`resultados/benchmark.json`**. El archivo se genera al ejecutar el comando; puede regenerarse en el equipo de la sustentación.

Se estudian tanto los tiempos medidos como las comparaciones y la altura del AVL. Los tiempos varían con el procesador, la versión de Node, otras aplicaciones y la optimización del motor de JavaScript. Para interpretar el comportamiento conviene observar varios tamaños y los contadores de trabajo, no un único tiempo pequeño.

El experimento aporta evidencia observable. **No demuestra matemáticamente `O(log n)`.** La explicación de esa cota se basa en que el AVL conserva altura logarítmica y una búsqueda recorre un solo camino desde la raíz.

## 7. Archivos principales

| Ruta | Contenido |
|---|---|
| `README.md` | Ejecución, decisiones, análisis y guía de sustentación |
| `package.json` | Requisitos y comandos npm |
| `index.html` | Entrada de la aplicación modular |
| `styles.css` | Presentación visual y adaptación al tamaño de pantalla |
| `Nodo.html` | Versión portable generada para apertura directa |
| `src/app.js` | Eventos de la interfaz, listado, mensajes y persistencia local |
| `src/treeView.js` | Representación gráfica del heap y del AVL |
| `src/MaxHeap.js` | Heap y comparador de prioridades |
| `src/AVLTree.js` | Índice AVL y rotaciones |
| `src/TaskManager.js` | Operaciones integradas y validaciones |
| `src/scenarios.js` | Datos de productividad y casos de rotación |
| `tests/` | Pruebas del núcleo y su integración |
| `scripts/serve.mjs` | Servidor estático local |
| `scripts/benchmark.mjs` | Mediciones de búsqueda |
| `scripts/build-portable.mjs` | Generación de la versión portable |
| `resultados/benchmark.json` | Resultados generados por el benchmark |

Las fuentes son la referencia para revisar y modificar el proyecto. `Nodo.html` se regenera a partir de ellas para evitar mantener dos copias divergentes de los algoritmos.

## 8. Guion de demostración de 5 a 7 minutos

| Tiempo orientativo | Acción y explicación |
|---|---|
| `0:00–0:45` | Presentar el problema: atender tareas por importancia y recuperar una tarea concreta rápidamente. Identificar el papel del heap y del AVL. |
| `0:45–1:40` | Cargar las tareas de productividad. Mostrar campos y siguiente tarea. Explicar que `101` precede a `102` por llegada, y que ambas preceden a `105` por vencimiento. El orden completo inicial es `101, 102, 105, 103, 104`. |
| `1:40–2:30` | Buscar el ID `103` y después uno inexistente. Relacionar la búsqueda con el AVL y mostrar la diferencia entre buscar por ID y consultar la raíz del heap. |
| `2:30–3:30` | Editar la tarea `104`: prioridad alta y vencimiento en el día actual. Mostrar cómo pasa a ser la siguiente. Completarla y comprobar que desaparece del heap, del AVL y de la lista. |
| `3:30–4:30` | Cargar el ejemplo LL y abrir Estructuras. Explicar por qué `30, 20, 10` requieren un giro a la derecha y dejan raíz `20`. |
| `4:30–5:30` | Cargar LR y explicar sus dos giros. Mencionar que la eliminación también actualiza alturas y puede exigir reequilibrio en varios ancestros. |
| `5:30–6:30` | Presentar la ejecución de las pruebas y un resultado del benchmark. Explicar las cotas y separar las operaciones del núcleo del dibujo y el guardado. |

Preparar la terminal con los comandos y los resultados antes de exponer. Practicar la creación, edición y finalización también desde un estado vacío permite demostrar que el programa no depende de los ejemplos precargados.

### Preguntas que el equipo debe poder responder

**¿Por qué se necesitan dos estructuras?** El heap facilita consultar o retirar la mayor prioridad; el AVL permite buscar un ID específico. Cada una resuelve una consulta diferente sobre las mismas tareas.

**¿Por qué el heap no sirve para buscar rápidamente cualquier ID?** Su propiedad organiza la precedencia entre padres e hijos, no una relación de orden por ID. El objeto localizado por el AVL proporciona el índice necesario para retirarlo del heap.

**¿Consultar y extraer la siguiente tarea cuestan lo mismo?** Consultar lee la raíz en `O(1)`. Extraer debe reparar el heap y retirar el ID del AVL, con costo `O(log n)`.

**¿Qué evita que una tarea quede solo en una estructura?** La GUI solicita las mutaciones a `TaskManager`, que coordina ambas. Las pruebas comprueban igualdad de IDs e invariantes después de operaciones mixtas.

**¿Qué sucede al editar la prioridad?** Se modifica la tarea compartida y se usa `repairAt(heapIndex)` para restaurar su posición. El ID sigue igual y no requiere reorganizar el AVL.

**¿Por qué no basta con un arreglo y `sort()`?** El objetivo académico es implementar y mantener las estructuras solicitadas. Ordenar toda la colección en cada operación realiza trabajo distinto al ajuste de un camino del heap o del AVL.

**¿Cómo se elimina un nodo AVL con dos hijos?** Se extrae el sucesor del subárbol derecho, se mueve su referencia y se reequilibran los ancestros; no se cambia el ID de la tarea compartida.

**¿Un tiempo de ejecución pequeño prueba complejidad logarítmica?** No. La cota proviene del análisis de la altura y del camino recorrido; las mediciones permiten contrastar el comportamiento en ejecuciones concretas.

## 9. Equipo y entrega del repositorio

La guía establece un **grupo de tres estudiantes**. Completar estos datos antes de entregar:

| Integrante | Nombre completo | Código estudiantil |
|---|---|---|
| 1 | Por completar | Por completar |
| 2 | Por completar | Por completar |
| 3 | Por completar | Por completar |

Para entregar el repositorio en GitHub:

1. Crear un repositorio con el nombre elegido por el equipo.
2. Subir el contenido completo del proyecto, conservando las carpetas `src/`, `scripts/` y `tests/`.
3. Incluir este README, las fuentes, la versión portable generada y los resultados que se quieran presentar.
4. Descargar o clonar esa copia y comprobar `npm start`, `npm test` y `npm run benchmark` desde su carpeta.
5. Verificar que el profesor tenga acceso y entregar la URL del repositorio.

La publicación y la URL concreta del repositorio corresponden al equipo; este README no presupone que ya esté publicado.

## 10. Fuentes y correspondencia con la guía

- **Guía académica: “Implementación de Colas de Prioridad con Montículos y Árboles AVL para Indexación”, archivo “Proyecto ADA1 (1).pdf”, páginas 1–3.** La página 1 establece estructuras, operaciones y pruebas; la página 2 desarrolla el caso de tareas; la página 3 exige GUI, grupo de tres, lenguaje permitido, repositorio y README.
- [MDN: Using modules on the web](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web), para la ejecución de módulos mediante un servidor local.
- [Node.js: Test runner](https://nodejs.org/api/test.html), documentación del ejecutor integrado utilizado por las pruebas.

El max-heap, el AVL, sus operaciones y la GUI corresponden al enunciado. El nombre Nodo, los desempates por fecha y llegada, `heapIndex`, las visualizaciones y la versión portable son decisiones de diseño para hacerlo utilizable y facilitar su explicación.
