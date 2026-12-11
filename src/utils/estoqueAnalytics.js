// Motor deterministico do Pergunte ao Estoque - fase 1
// Reutiliza as mesmas lentes de classificacao da Visao Geral.
import { aplicarLentesIndependentes } from '../hooks/useVisaoGeralData'

const num = (v) => {
  if (v === null || v === undefined || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const norm = (v) => String(v ?? '').trim().toUpperCase()
const periodoValido = (p) => p && Number.isInteger(Number(p.ano)) && Number.isInteger(Number(p.mes)) && Number(p.mes) >= 1 && Number(p.mes) <= 12
const chavePeriodo = (p) => `${Number(p.ano)}-${String(Number(p.mes)).padStart(2, '0')}`
const periodoLinha = (r) => ({ ano: Number(r.ano_referencia), mes: Number(r.mes_referencia) })

export function prepararEstoque(dados = []) {
  if (!Array.isArray(dados)) return []
  return dados.map((original) => {
    const r = { ...original, unidade_almoxarifado: norm(original.unidade_almoxarifado) }
    aplicarLentesIndependentes(r)
    return r
  })
}

export function periodosDisponiveis(dados = []) {
  return [...new Set(dados.map((r) => periodoLinha(r)).filter(periodoValido).map(chavePeriodo))].sort()
}

export function ultimoPeriodo(dados = []) {
  const periodos = periodosDisponiveis(dados)
  if (!periodos.length) return null
  const [ano, mes] = periodos[periodos.length - 1].split('-').map(Number)
  return { ano, mes }
}

export function filtrarEstoque(dados = [], filtros = {}) {
  const { periodos, unidades, escopo, tipos, ge, codigoProduto, regiao, segmento } = filtros
  const ps = Array.isArray(periodos) && periodos.length ? new Set(periodos.filter(periodoValido).map(chavePeriodo)) : null
  const us = Array.isArray(unidades) && unidades.length ? new Set(unidades.map(norm)) : null
  const ts = Array.isArray(tipos) && tipos.length ? tipos.map((t) => norm(t)) : null
  return dados.filter((r) => {
    if (ps && !ps.has(chavePeriodo(periodoLinha(r)))) return false
    const u = norm(r.unidade_almoxarifado)
    if (us && !us.has(u)) return false
    if (escopo === 'ativas' && u.includes('GERENCIAL')) return false
    if (escopo === 'gerenciais' && !u.includes('GERENCIAL')) return false
    if (ge && norm(r.ge) !== norm(ge)) return false
    if (codigoProduto && norm(r.codigo_produto) !== norm(codigoProduto)) return false
    if (regiao && norm(r['Região'] ?? r.regiao) !== norm(regiao)) return false
    if (segmento && norm(r['Segmento'] ?? r.segmento) !== norm(segmento)) return false
    if (ts && !ts.some((t) => ({
      'CRITICO': r._isCritico, 'CRÍTICO': r._isCritico,
      'OBSOLETO': r._isObsoleto, 'OBRA': r._isObra,
      'INSUMO': r._isInsumo, 'OPERACIONAL': r._isOperacional,
    })[t])) return false
    return true
  })
}

export function somarCampo(dados = [], campo) {
  return dados.reduce((s, r) => s + num(r[campo]), 0)
}

export function resumoFechamento(dadosPreparados, periodo, filtros = {}) {
  if (!periodoValido(periodo)) return { ok: false, erro: 'Periodo invalido.' }
  const disponiveis = periodosDisponiveis(dadosPreparados)
  if (!disponiveis.includes(chavePeriodo(periodo))) return { ok: false, erro: 'Periodo nao disponivel na base carregada.', periodo }
  const linhas = filtrarEstoque(dadosPreparados, { ...filtros, periodos: [periodo] })
  const skusComSaldo = new Set(linhas.filter((r) => num(r.qtde_saldo_atual) > 0 && r.codigo_produto).map((r) => String(r.codigo_produto)))
  return {
    ok: true, periodo, filtros, registros: linhas.length,
    valorEstoque: somarCampo(linhas, 'valor_saldo_atual'),
    compras: somarCampo(linhas, 'valor_entrada_compras'),
    consumoBruto: linhas.reduce((s, r) => s + Math.abs(num(r.valor_saida_cons_interno)), 0),
    consumoLiquido: somarCampo(linhas, 'valor_saida_cons_interno'),
    skusComSaldo: skusComSaldo.size,
  }
}

export function serieMensal(dadosPreparados, filtros = {}) {
  const periodos = periodosDisponiveis(dadosPreparados)
  return periodos.map((chave) => {
    const [ano, mes] = chave.split('-').map(Number)
    return resumoFechamento(dadosPreparados, { ano, mes }, filtros)
  })
}

export function compararFechamentos(dadosPreparados, inicial, final, filtros = {}) {
  const a = resumoFechamento(dadosPreparados, inicial, filtros)
  const b = resumoFechamento(dadosPreparados, final, filtros)
  if (!a.ok || !b.ok) return { ok: false, erro: a.erro || b.erro }
  const diferenca = b.valorEstoque - a.valorEstoque
  return {
    ok: true, inicial: a, final: b, diferenca,
    variacaoPercentual: a.valorEstoque === 0 ? null : (diferenca / a.valorEstoque) * 100,
    observacao: a.valorEstoque === 0 ? 'Sem base percentual comparavel.' : null,
  }
}

export function rankingUnidades(dadosPreparados, periodo, filtros = {}, limite = 10) {
  if (!periodoValido(periodo) || !periodosDisponiveis(dadosPreparados).includes(chavePeriodo(periodo))) {
    return { ok: false, erro: 'Periodo nao disponivel na base carregada.' }
  }
  const linhas = filtrarEstoque(dadosPreparados, { ...filtros, periodos: [periodo] })
  const mapa = new Map()
  for (const r of linhas) {
    const unidade = norm(r.unidade_almoxarifado) || 'SEM UNIDADE'
    mapa.set(unidade, (mapa.get(unidade) || 0) + num(r.valor_saldo_atual))
  }
  const n = Math.max(1, Math.min(100, Number.isFinite(Number(limite)) ? Math.trunc(Number(limite)) : 10))
  return { ok: true, periodo, filtros, registros: linhas.length, itens: [...mapa].map(([unidade, valor]) => ({ unidade, valor })).sort((a, b) => b.valor - a.valor).slice(0, n) }
}
