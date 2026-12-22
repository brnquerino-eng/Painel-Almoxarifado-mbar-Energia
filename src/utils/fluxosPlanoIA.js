// Executor deterministico de planos validados de consumo e compras.
// Consumo bruto: soma do valor absoluto de cada saida interna.
import { criarCatalogoInteligente } from './catalogoInteligente';
import { resolverEscopoUnidades } from './resolvedorEscopoUnidades';

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const moeda = v => new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(v);
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const pct = v => Number.isFinite(v) ? `${v.toFixed(2).replace('.', ',')}%` : 'Não aplicável';
const rotulo = p => `${String(p.mes).padStart(2,'0')}/${p.ano}`;
const chave = p => `${Number(p.ano)}-${Number(p.mes)}`;
const tabela = (cols, linhas) => `| ${cols.join(' | ')} |\n| ${cols.map(() => ':---').join(' | ')} |\n${linhas.map(l => `| ${l.map(v => String(v ?? '').replace(/\|/g, '/')).join(' | ')} |`).join('\n')}`;
const valido = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes >= 1 && p.mes <= 12;
const valorDe = (r, indicador) => indicador === 'compras' ? num(r.valor_entrada_compras) : Math.abs(num(r.valor_saida_cons_interno));

export function executarPlanoFluxosIA(plano, dados, contexto = {}) {
  if (!plano || plano.base !== 'estoque' || !['consumo','compras'].includes(plano.indicador)) return null;
  if (!Array.isArray(dados) || !dados.length) return {ok:false, texto:'Base de estoque indisponível.'};
  if (!Array.isArray(plano.empresas) || !Array.isArray(plano.regioes)) return {ok:false, texto:'Filtros inválidos.'};
  const catalogo = criarCatalogoInteligente(dados);
  if (plano.empresas.some(x => !catalogo.empresas.includes(x)) || plano.regioes.some(x => !catalogo.regioes.includes(x)))
    return {ok:false, texto:'Empresa ou região fora do catálogo autorizado.'};
  const periodos = plano.periodos;
  if (!Array.isArray(periodos) || !periodos.length || periodos.some(p => !valido(p)))
    return {ok:false, texto:'Informe um fechamento válido.'};
  const existentes = new Set(dados.map(r => chave({ano:r.ano_referencia, mes:r.mes_referencia})));
  const ausentes = periodos.filter(p => !existentes.has(chave(p)));
  if (ausentes.length) return {ok:false, texto:`Fechamentos indisponíveis: ${ausentes.map(rotulo).join(', ')}.`};
  const resolucoes = periodos.map(p => ({periodo:p, resultado:resolverEscopoUnidades(plano.empresas, plano.escopo, dados, p)}));
  const falha = resolucoes.find(x => !x.resultado.ok);
  if (falha) return {ok:false, texto:`${rotulo(falha.periodo)}: ${falha.resultado.erro}`};
  const selecionados = dados.filter(r => {
    const res = resolucoes.find(x => chave(x.periodo) === chave({ano:r.ano_referencia,mes:r.mes_referencia}));
    if (!res) return false;
    const u = norm(r.unidade_almoxarifado);
    if (plano.escopo === 'ativas' && u.includes('GERENCIAL')) return false;
    if (plano.escopo === 'gerenciais' && !u.includes('GERENCIAL')) return false;
    if (plano.empresas.length && !res.resultado.unidades.some(x => norm(x) === u)) return false;
    if (plano.regioes.length && !plano.regioes.some(x => norm(x) === norm(r['Região'] ?? r.regiao))) return false;
    return true;
  });
  if (!selecionados.length) return {ok:false, texto:'Nenhum registro para os filtros e fechamentos solicitados.'};
  const grupos = new Map();
  const porRegiao = plano.regioes.length > 0 && !plano.empresas.length;
  for (const r of selecionados) {
    const nome = String(porRegiao ? (r['Região'] ?? r.regiao ?? '') : (r.unidade_almoxarifado ?? '')).trim();
    if (!nome) continue;
    const k = norm(nome);
    const atual = grupos.get(k) || {nome, valor:0, registros:0};
    atual.valor += valorDe(r, plano.indicador);
    atual.registros++;
    grupos.set(k, atual);
  }
  const lista = [...grupos.values()].sort((a,b) => b.valor - a.valor);
  if (!lista.length) return {ok:false, texto:'Nenhuma unidade ou região encontrada para o recorte.'};
  const total = selecionados.reduce((s,r) => s + valorDe(r,plano.indicador), 0);
  const indicador = plano.indicador === 'compras' ? 'compras' : 'consumo bruto';
  const periodoLabel = periodos.map(rotulo).join(', ');
  const contextoNovo = {...contexto, periodos, empresas:plano.empresas, regioes:plano.regioes, escopo:plano.escopo === 'todos' ? null : plano.escopo, indicador:plano.indicador};
  const auditoria = {fonte:'Memória autorizada do painel', indicador:plano.indicador, operacao:plano.operacao, periodos, empresasSolicitadas:plano.empresas, unidadesPorPeriodo:resolucoes.map(x => ({periodo:x.periodo,unidades:x.resultado.unidades})), regioes:plano.regioes, escopo:plano.escopo, registros:selecionados.length, metodologia:plano.indicador === 'consumo' ? 'Soma de ABS(valor_saida_cons_interno) por registro.' : 'Soma de valor_entrada_compras por registro.'};
  let texto;
  if (plano.operacao === 'total') {
    texto = `### Total de ${indicador} | ${periodoLabel}\n\n` +
      tabela([porRegiao ? 'Região' : 'Unidade', 'Valor'], lista.map(x => [x.nome,moeda(x.valor)])) +
      `\n\n- **Total consolidado:** ${moeda(total)}.\n- **Registros considerados:** ${inteiro(selecionados.length)}.`;
  } else if (plano.operacao === 'ranking') {
    const limite = Math.max(1,Math.min(50,Number.isInteger(plano.limite) ? plano.limite : 10));
    const top = lista.slice(0,limite);
    texto = `### Ranking de ${indicador} | ${periodoLabel}\n\n` +
      tabela(['#',porRegiao ? 'Região' : 'Unidade','Valor','Participação'],top.map((x,i) => [i+1,x.nome,moeda(x.valor),pct(total ? 100*x.valor/total : NaN)])) +
      `\n\n- **Total do recorte:** ${moeda(total)}.\n- **Registros considerados:** ${inteiro(selecionados.length)}.`;
  } else if (plano.operacao === 'comparar' && periodos.length === 1) {
    if (lista.length !== 2) return {ok:false,texto:'A comparação exige exatamente duas unidades ou regiões com registros.'};
    const [maior,menor] = lista;
    const diferenca = maior.valor - menor.valor;
    texto = `### Comparação de ${indicador} | ${periodoLabel}\n\n` +
      tabela([porRegiao ? 'Região' : 'Unidade','Valor','Participação'],lista.map(x => [x.nome,moeda(x.valor),pct(total ? 100*x.valor/total : NaN)])) +
      `\n\n- **Maior valor:** ${maior.nome}.\n- **Diferença financeira:** ${moeda(diferenca)}.\n- **Diferença percentual sobre o menor:** ${menor.valor ? pct(100*diferenca/menor.valor) : 'Não aplicável (base zero)'}.\n- **Total combinado:** ${moeda(total)}.`;
  } else if ((plano.operacao === 'comparar' && periodos.length === 2) || plano.operacao === 'evolucao') {
    const serie = [...new Map(periodos.map(p => [chave(p),p])).values()].sort((a,b) => a.ano-b.ano || a.mes-b.mes).map(p => {
      const linhas = selecionados.filter(r => chave({ano:r.ano_referencia,mes:r.mes_referencia}) === chave(p));
      return {periodo:p,valor:linhas.reduce((s,r) => s+valorDe(r,plano.indicador),0),registros:linhas.length};
    });
    if (plano.operacao === 'comparar' && serie.length !== 2) return {ok:false,texto:'Informe dois fechamentos distintos.'};
    texto = `### ${plano.operacao === 'comparar' ? 'Comparação' : 'Evolução'} de ${indicador}\n\n` +
      tabela(['Fechamento','Valor','Registros'],serie.map(x => [rotulo(x.periodo),moeda(x.valor),inteiro(x.registros)]));
    if (plano.operacao === 'comparar') {
      const diferenca = serie[1].valor - serie[0].valor;
      texto += `\n\n- **Variação financeira:** ${moeda(diferenca)}.\n- **Variação percentual:** ${serie[0].valor ? pct(100*diferenca/serie[0].valor) : 'Não aplicável (base zero)'}.`;
    }
  } else return null;
  texto += plano.indicador === 'consumo' ? '\n\n**Metodologia:** consumo bruto = soma dos valores absolutos das saídas internas por registro.' : '\n\n**Metodologia:** compras = soma das entradas de compras por registro.';
  return {ok:true,texto,contexto:contextoNovo,auditoria};
}
