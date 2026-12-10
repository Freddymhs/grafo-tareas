#!/usr/bin/env node
// Reacomoda los nodos YA GUARDADOS de un proyecto para que sus líneas no se crucen (2026-12-10).
// Usa el mismo algoritmo que el layout del visor (grafo-tareas.vr/src/lib/desenredar.ts): intercambia lugares y mueve a
// lugares libres; no inventa un mapa nuevo, así que lo que ya estaba bien se queda donde estaba.
//
//   bin/desenredar-proyecto.mjs --api <url/api/v1> --proyecto <uuid>                  solo mide (no escribe nada)
//   bin/desenredar-proyecto.mjs --api <url/api/v1> --proyecto <uuid> --aplicar        guarda; antes deja el respaldo
//   bin/desenredar-proyecto.mjs --restaurar <respaldo.json> --api <url/api/v1>        vuelve a las posiciones del respaldo
//
// Respaldo: --respaldo <archivo> (por defecto ./respaldo-posiciones-<proyecto>.json). Node 22.18+ (corre el .ts directo).
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { desenredar, contarCruces } from '../grafo-tareas.vr/src/lib/desenredar.ts'
import { LINEAS_MINIMAS, medidasEtiqueta } from '../grafo-tareas.vr/src/lib/constants/etiquetas.ts'

// SSOT: grafo-tareas.vr/src/lib/layout.ts (ALTURA_OJOS). No se importa de ahí porque layout.ts trae d3 y rutas sin extensión.
const ALTURA_OJOS = 1.3
const LOTE_NODOS = 100
const TOLERANCIA_CHOQUE = 0.011
const MARGEN_LIMITES_RADIOS = 1

const { values } = parseArgs({
  options: {
    api: { type: 'string' },
    proyecto: { type: 'string' },
    aplicar: { type: 'boolean', default: false },
    respaldo: { type: 'string' },
    restaurar: { type: 'string' },
  },
})
const api = values.api ?? process.env.GRAFO_API
if (!api) throw new Error('Falta --api (o GRAFO_API): la URL de la API con /api/v1')

const pedir = async (ruta, opciones) => {
  const respuesta = await fetch(`${api}${ruta}`, opciones)
  const cuerpo = await respuesta.json()
  if (cuerpo.statusCode >= 400) throw new Error(`${ruta} -> ${JSON.stringify(cuerpo)}`)
  return cuerpo.data
}
const guardar = (posiciones) =>
  pedir('/nodos/posiciones', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ posiciones }),
  })

if (values.restaurar) {
  const { posiciones } = JSON.parse(readFileSync(values.restaurar, 'utf8'))
  console.log(JSON.stringify(await guardar(posiciones)))
  process.exit(0)
}
if (!values.proyecto) throw new Error('Falta --proyecto <uuid>')

const primera = await pedir(`/nodos?limit=${LOTE_NODOS}&offset=0`)
const desfases = Array.from({ length: Math.ceil(primera.total / LOTE_NODOS) }, (_, i) => i * LOTE_NODOS)
const lotes = await Promise.all(
  desfases.map(async (desde) =>
    desde === 0 ? primera.data : (await pedir(`/nodos?limit=${LOTE_NODOS}&offset=${desde}`)).data,
  ),
)
const nodos = lotes.flat().filter((nodo) => nodo.proyectoId === values.proyecto && nodo.posX !== null)
const ids = new Set(nodos.map(({ id }) => id))
const conexiones = (await pedir('/conexiones')).filter((c) => ids.has(c.origenId) && ids.has(c.destinoId))
console.log(`nodos con posición: ${nodos.length} · conexiones: ${conexiones.length}`)
if (nodos.length === 0) throw new Error('Ningún nodo con posición en ese proyecto: ¿el uuid es el del proyecto?')

const { celda } = medidasEtiqueta(LINEAS_MINIMAS)
const aspecto = celda.ancho / celda.alto
const radio = celda.ancho / 2
const aPlano = ({ posX, posY, posZ }) => ({
  x: Math.atan2(posX, -posZ) * Math.hypot(posX, posZ),
  y: (posY - ALTURA_OJOS) * aspecto,
})
const lugares = nodos.map((nodo) => ({ id: nodo.id, punto: aPlano(nodo), radio }))
const xs = lugares.map(({ punto }) => punto.x)
const ys = lugares.map(({ punto }) => punto.y)
const limites = {
  minX: Math.min(...xs) - MARGEN_LIMITES_RADIOS * radio,
  maxX: Math.max(...xs) + MARGEN_LIMITES_RADIOS * radio,
  minY: Math.min(...ys) - MARGEN_LIMITES_RADIOS * radio,
  maxY: Math.max(...ys) + MARGEN_LIMITES_RADIOS * radio,
}
const antes = new Map(lugares.map(({ id, punto }) => [id, punto]))
const despues = desenredar(lugares, conexiones, limites)
const puntos = [...despues.values()]
const choques = puntos.flatMap((p, i) => puntos.slice(i + 1).filter((q) => Math.hypot(p.x - q.x, p.y - q.y) < 2 * radio - TOLERANCIA_CHOQUE))
console.log(`cruces: ${contarCruces(antes, conexiones)} -> ${contarCruces(despues, conexiones)} · etiquetas que se pisan: ${choques.length}`)

if (!values.aplicar) {
  console.log('Solo medido. Con --aplicar se guarda (y deja el respaldo).')
  process.exit(0)
}
const respaldo = values.respaldo ?? `./respaldo-posiciones-${values.proyecto}.json`
writeFileSync(respaldo, JSON.stringify({ posiciones: nodos.map(({ id, posX, posY, posZ }) => ({ id, x: posX, y: posY, z: posZ })) }))
const radioDelMapa = ({ posX, posZ }) => Math.hypot(posX, posZ)
const radios = new Map(nodos.map((nodo) => [nodo.id, radioDelMapa(nodo)]))
const centro = 0
const nuevas = [...despues].map(([id, { x, y }]) => {
  const r = radios.get(id)
  const angulo = centro + x / r
  return { id, x: r * Math.sin(angulo), y: ALTURA_OJOS + y / aspecto, z: -r * Math.cos(angulo) }
})
console.log(`respaldo: ${respaldo}`)
console.log(JSON.stringify(await guardar(nuevas)))
