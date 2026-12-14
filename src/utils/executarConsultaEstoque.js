import { analisarFechamentos } from './analiseTemporalEstoque';
// Ponte entre o interpretador e os calculos locais.
// Importar no componente PergunteAoEstoque.
import { prepararEstoque, ultimoPeriodo, resumoFechamento, compararFechamentos, rankingUnidades } from './estoqueAnalytics'
import { interpretarPergunta } from './interpretadorPerguntas'

const brl = (n) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
const inteiro = (n) => new Intl.NumberFormat('pt-BR').format(n)
const mes = (p) => `${String(p.mes).padStart(2, '0')}/${p.ano}`
const pct = (n) => n == null ? 'Nao aplicavel (base anterior zero)' : `${n.toFixed(2).replace('.', ',')}%`

export function executarConsultaEstoque(dados, pergunta, contexto = {}) {
  if (!Array.isArray(dados) || !dados.length) {
    return { ok: false, texto: 'A base de estoque nao esta disponivel na memoria.' }
  }
  const preparados = prepararEstoque(dados)
  const plano = interpretarPergunta(pergunta, contexto, ultimoPeriodo(preparados))
  if (!plano.ok) return { ok: false, texto: plano.motivo, contexto }
  if (plano.operacao === 'analiseTemporal') {
    const ps = [...new Set(preparados.filter(r => Number(r.ano_referencia) === plano.ano).map(r => Number(r.mes_referencia)))].filter(m => m >= 1 && m <= 12).sort((a,b)=>a-b).map(mes=>({ano:plano.ano,mes}));
    const operacao = plano.tipo === 'media' ? 'media' : plano.tipo === 'evolucao' ? 'evolucao' : 'ranking_temporal';
    const r = analisarFechamentos(preparados,ps,{escopo:contexto.escopo||null,empresas:contexto.empresas||[],regioes:contexto.regioes||[],ordem:plano.tipo==='menor'?'menor':'maior'},operacao,1);
    return {...r,contexto:r.ok?{...contexto,...r.contexto}:contexto};
  }
  const { operacao, periodos, filtros } = plano
  let resultado
  if (operacao === 'resumoFechamento') resultado = resumoFechamento(preparados, periodos[0], filtros)
  else if (operacao === 'compararFechamentos') resultado = compararFechamentos(preparados, periodos[0], periodos[1], filtros)
  else if (operacao === 'rankingUnidades') resultado = rankingUnidades(preparados, periodos[0], filtros)
  else return { ok: false, texto: 'Operacao ainda nao suportada.', contexto }
  if (!resultado.ok) return { ok: false, texto: resultado.erro, contexto }
  const filtrosTexto = [filtros.escopo && `Unidades: ${filtros.escopo}`, filtros.tipos?.length && `Categorias: ${filtros.tipos.join(', ')}`].filter(Boolean).join(' | ') || 'Sem filtros adicionais'
  let texto
  if (operacao === 'resumoFechamento') {
    texto = `### Estoque em ${mes(resultado.periodo)}\n\n` +
      `- **Valor do estoque:** ${brl(resultado.valorEstoque)}\n` +
      `- **Registros considerados:** ${inteiro(resultado.registros)}\n` +
      `- **SKUs distintos com saldo:** ${inteiro(resultado.skusComSaldo)}\n\n` +
      `**Filtros:** ${filtrosTexto}`
  } else if (operacao === 'compararFechamentos') {
    texto = `### Comparativo de estoque\n\n` +
      `| Indicador | ${mes(resultado.inicial.periodo)} | ${mes(resultado.final.periodo)} |\n` +
      `| :--- | ---: | ---: |\n` +
      `| Valor do estoque | ${brl(resultado.inicial.valorEstoque)} | ${brl(resultado.final.valorEstoque)} |\n` +
      `| Registros | ${inteiro(resultado.inicial.registros)} | ${inteiro(resultado.final.registros)} |\n\n` +
      `- **Variacao financeira:** ${brl(resultado.diferenca)}\n` +
      `- **Variacao percentual:** ${pct(resultado.variacaoPercentual)}\n\n` +
      `**Filtros:** ${filtrosTexto}`
  } else {
    const linhas = resultado.itens.map((r, i) => `| ${i + 1} | ${r.unidade.replace(/\|/g, '/')} | ${brl(r.valor)} |`).join('\n')
    texto = `### Ranking de unidades em ${mes(resultado.periodo)}\n\n` +
      `| # | Unidade | Valor do estoque |\n| ---: | :--- | ---: |\n${linhas || '| - | Nenhuma unidade encontrada | - |'}\n\n` +
      `**Filtros:** ${filtrosTexto}`
  }
  return { ok: true, texto, contexto: plano.contexto, auditoria: { operacao, periodos, filtros, registros: resultado.registros ?? resultado.final?.registros, fonte: 'Memoria autorizada do painel' } }
}
