/**
 * A heavy job, complete: the lessons that give it to a worker show this same file, so what is
 * copied from any of them runs.
 */
export const FIX_PHOTO = `// Un trabajo pesado: sacarle el grano a una foto.
// Cada punto queda en el promedio de los de cerca.
const CERCA = 8;

function promedio(foto, x, y, color) {
  const { data, width, height } = foto;
  let suma = 0;
  let cuantos = 0;
  for (let v = y - CERCA; v <= y + CERCA; v++) {
    for (let h = x - CERCA; h <= x + CERCA; h++) {
      if (h < 0 || h >= width) continue;
      if (v < 0 || v >= height) continue;
      suma += data[(v * width + h) * 4 + color];
      cuantos++;
    }
  }
  return suma / cuantos;
}

// La foto entera, o una franja. No sabe quién la
// llama: sirve en los dos hilos.
export function arreglar(
  foto,
  desde = 0,
  hasta = foto.height,
) {
  const { width } = foto;
  const lista = new ImageData(width, hasta - desde);
  // Cada punto son 4: rojo, verde, azul y alfa.
  for (let i = 0; i < lista.data.length; i++) {
    const punto = Math.floor(i / 4);
    const x = punto % width;
    const y = desde + Math.floor(punto / width);
    lista.data[i] = promedio(foto, x, y, i % 4);
  }
  return lista;
}`;
