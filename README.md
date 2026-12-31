# GTA Bilbao

Juego en 3D estilo GTA ambientado en Ametzola (Bilbao), hecho con three.js.

- Calles: © colaboradores de OpenStreetMap (ODbL)
- Relieve: MDT05 LiDAR © Instituto Geográfico Nacional
- Coches: KayKit (CC0) · Personaje: Mixamo

## Estructura
- `index.html` – página del juego
- `css/style.css` – estilos de la interfaz
- `js/game.js` – código del juego
- `data/ametzola.json` – mapa (calles, edificios, parques, relieve)
- `models/` – modelos 3D

## Jugar
Publicado con GitHub Pages (Settings → Pages → rama `main`, carpeta raíz).

## Texturas
Las texturas fotográficas de `textures/` son CC0 de [Poly Haven](https://polyhaven.com). Para añadir más, se escribe el nombre en `textures/lista.txt` y GitHub Actions las descarga solo.

## Datos de edificios
Forma y número de plantas de cada edificio: Catastro de Bizkaia, Diputación Foral de Bizkaia, servicio INSPIRE de Edificios (CC BY 4.0). Se descargan con el proceso `.github/workflows/datos.yml` a `data/raw` y se convierten a `data/catastro.json`.
