// src/utils/continuidadeComparacao.js
// Aplica alteracoes de escopo a uma comparacao anterior, sem IA.
import { analisarFechamentos } from './analiseTemporalEstoque';

const normalizar = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const valido = (p) => p && Number.isInteger(Number(p.ano)) && Number.isInteger(Number(p.mes)) && Number(p.mes) >= 1 && Number(p.mes) <= 12;

export function continuarComparacao(pergunta, contexto = {}, estoqueData = []) {
  const texto = normalizar(pergunta);
  const filtroAtivas = /\b(ativas|ativa|sem gerenciais|exceto gerenciais)\b/.test(texto);
  const filtroGerenciais = /\b(gerenciais|gerencial)\b/.test(texto) && !/\b(sem|exceto)\s+(?:as\s+)?gerenciais\b/.test(texto);
  const removerFiltro = /\b(todas as unidades|sem filtro de unidade|base completa)\b/.test(texto);
  if (!filtroAtivas && !filtroGerenciais && !removerFiltro) return null;
  // Nao intercepta novas perguntas com indicador, periodo ou operacao explicitos.
  if (/\b(20\d{2}|compare|comparar|consumo|compras|inventario|ranking|maior|menor|media|evolucao)\b/.test(texto)) return null;
  const ps = contexto.periodos;
  if (!Array.isArray(ps) || ps.length !== 2 || !ps.every(valido)) return null;
  // Dois periodos distintos no ultimo contexto valido representam a comparacao em andamento.
  if (ps[0].ano === ps[1].ano && ps[0].mes === ps[1].mes) return null;
  if (contexto.operacao && !['comparar', 'compararFechamentos', 'total', 'resumoFechamento'].includes(contexto.operacao)) return null;
  if (contexto.indicador && contexto.indicador !== 'valor_estoque') return null;
  const escopo = removerFiltro ? null : filtroAtivas ? 'ativas' : 'gerenciais';
  const filtros = {
    escopo,
    empresas: Array.isArray(contexto.empresas) ? contexto.empresas : [],
    regioes: Array.isArray(contexto.regioes) ? contexto.regioes : [],
  };
  const resultado = analisarFechamentos(estoqueData, ps, filtros, 'comparar');
  if (!resultado.ok) return resultado;
  return {
    ...resultado,
    contexto: {
      ...contexto,
      ...resultado.contexto,
      periodos: ps,
      operacao: 'comparar',
      indicador: 'valor_estoque',
      escopo,
    },
    auditoria: { ...resultado.auditoria, operacao: 'comparar', interpretacao: 'Continuidade local de filtros' },
  };
}
