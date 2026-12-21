import { test } from "node:test"
import assert from "node:assert/strict"
import * as es from "../lib/colecciona-legal.ts"
import * as en from "../lib/colecciona-legal-en.ts"

const vars = new Proxy({}, { get: (_t, key) => `«${String(key)}»` }) as es.ContractVars
const shape = (blocks: es.DocBlock[]) => blocks.map((b) => (b.type === "table" ? `table:${b.rows.length}` : b.type))

test("la traducción corresponde a las versiones vigentes del contrato y las condiciones", () => {
  assert.equal(en.EN_CONTRACT_VERSION, es.COLECCIONA_CONTRACT_VERSION)
  assert.equal(en.EN_CONDITIONS_VERSION, es.COLECCIONA_CONDITIONS_VERSION)
})

test("tiene los mismos apartados que el español", () => {
  assert.deepEqual(shape(en.buildContractMainBlocksEn(vars)), shape(es.buildContractMainBlocks(vars)))
  assert.deepEqual(shape(en.buildAnnexBlocksEn(vars)), shape(es.buildAnnexBlocks(vars)))
  assert.deepEqual(shape(en.buildWithdrawalFormBlocksEn()), shape(es.buildWithdrawalFormBlocks()))
  assert.deepEqual(shape(en.buildConditionsBlocksEn()), shape(es.buildConditionsBlocks()))
})

test("usa los mismos datos de la compra", () => {
  const text = es.blocksToPlainText([...en.buildContractMainBlocksEn(vars), ...en.buildAnnexBlocksEn(vars)])
  for (const key of ["nombre_completo_socia", "precio_venta", "credito_aplicado", "importe_final", "estado_exterior", "accesorios"])
    assert.ok(text.includes(`«${key}»`), key)
})
