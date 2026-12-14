import { analisarFechamentos } from './analiseTemporalEstoque';
import { criarCatalogoInteligente } from './catalogoInteligente';
import { resolverEscopoUnidades } from './resolvedorEscopoUnidades';

const num = v => { const n=Number(v); return Number.isFinite(n)?n:0; };
const moeda = v => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const pct = v => Number.isFinite(v) ? `${v.toFixed(2).replace('.',',')}%` : 'Não aplicável';
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const norm = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const tabela = (col,rows) => `| ${col.join(' | ')} |\n| ${col.map(()=>':---').join(' | ')} |\n${rows.map(row=>`| ${row.map(x=>String(x??'').replace(/\|/g,'/')).join(' | ')} |`).join('\n')}`;
const periodoTexto = p => `${String(p.mes).padStart(2,'0')}/${p.ano}`;

export function executarPlanoIA(plano, estoqueData, contexto={}) {
 if (!plano || plano.base!=='estoque' || plano.indicador!=='valor_estoque') return null;
 const catalogoTemporal = criarCatalogoInteligente(estoqueData);
 if (!Array.isArray(plano.empresas)||!Array.isArray(plano.regioes)||
 !plano.empresas.every(x=>catalogoTemporal.empresas.includes(x))||
 !plano.regioes.every(x=>catalogoTemporal.regioes.includes(x)))
 return {ok:false,texto:'Empresa ou região não encontrada no catálogo autorizado.'};
 const ps = Array.isArray(plano.periodos) ? plano.periodos : [];
 const anoReferencia = Number(plano.ano_referencia);
 const periodosAno = Number.isInteger(anoReferencia) ? catalogoTemporal.periodos.filter(p => p.ano === anoReferencia) : [];
 const periodosResolvidos = ps.length ? ps : periodosAno;
 const operacaoTemporal = plano.operacao === 'ranking_temporal' || plano.operacao === 'media' || plano.operacao === 'evolucao' || (plano.operacao === 'comparar' && periodosResolvidos.length === 2);
 if (operacaoTemporal) {
  if (!periodosResolvidos.length) return {ok:false,texto:'Nenhum fechamento disponível para a análise.'};
  // Resolve a unidade por fechamento, evitando misturar disponibilidade de meses diferentes.
  const resolucoes = periodosResolvidos.map(p => ({periodo:p,resultado:resolverEscopoUnidades(plano.empresas,plano.escopo,estoqueData,p)}));
  const falha = resolucoes.find(x=>!x.resultado.ok);
  if(falha) return {ok:false,texto:`${periodoTexto(falha.periodo)}: ${falha.resultado.erro}`};
  // Filtragem por periodo antes de encaminhar ao motor temporal.
  const dadosSelecionados = estoqueData.filter(r => {
   const resolvida = resolucoes.find(x=>x.periodo.ano===Number(r.ano_referencia)&&x.periodo.mes===Number(r.mes_referencia));
   if(!resolvida) return false;
   const unidade = norm(r.unidade_almoxarifado);
   if(plano.escopo==='ativas'&&unidade.includes('GERENCIAL'))return false;
   if(plano.escopo==='gerenciais'&&!unidade.includes('GERENCIAL'))return false;
   if(plano.empresas.length&&!resolvida.resultado.unidades.some(x=>norm(x)===unidade))return false;
   if(plano.regioes.length&&!plano.regioes.some(x=>norm(x)===norm(r['Região']??r.regiao)))return false;
   return true;
  });
  // A análise temporal confere os fechamentos disponíveis; use a base integral
  // se não há filtros e a seleção já está completa.
  const resultado = analisarFechamentos(dadosSelecionados, periodosResolvidos, {
   escopo:null, empresas:[], regioes:[], ordem:plano.ordem || 'maior',
  }, plano.operacao, plano.limite || 12);
  if(resultado.ok) {
   resultado.contexto={...contexto,...resultado.contexto,empresas:plano.empresas,regioes:plano.regioes,escopo:plano.escopo==='todos'?null:plano.escopo};
   resultado.auditoria={...resultado.auditoria,unidadesPorPeriodo:resolucoes.map(x=>({periodo:x.periodo,unidades:x.resultado.unidades}))};
  }
  return resultado;
 }
 if (!['total','comparar','ranking'].includes(plano.operacao)) return null;
 if (!Array.isArray(plano.periodos) || plano.periodos.length!==1) return null;
 const p=plano.periodos[0];
 if(!Number.isInteger(p?.ano)||!Number.isInteger(p?.mes)||p.mes<1||p.mes>12)return null;
 if(!catalogoTemporal.periodos.some(x=>x.ano===p.ano&&x.mes===p.mes))return {ok:false,texto:`Fechamento ${periodoTexto(p)} indisponível.`};
 const resolucao = resolverEscopoUnidades(plano.empresas,plano.escopo,estoqueData,p);
 if (!resolucao.ok) return {ok:false,texto:resolucao.erro};
 const empresasResolvidas = resolucao.unidades;
 const rows=estoqueData.filter(r=>Number(r.ano_referencia)===p.ano&&Number(r.mes_referencia)===p.mes);
 const filtrados=rows.filter(r=>{
  const u=norm(r.unidade_almoxarifado);
  if(plano.escopo==='ativas'&&u.includes('GERENCIAL'))return false;
  if(plano.escopo==='gerenciais'&&!u.includes('GERENCIAL'))return false;
  if(plano.empresas.length&&!empresasResolvidas.some(x=>norm(x)===u))return false;
  if(plano.regioes.length&&!plano.regioes.some(x=>norm(x)===norm(r['Região']??r.regiao)))return false;
  return true;
 });
 const porRegiao=plano.regioes.length>0 && !plano.empresas.length;
 const grupos=new Map();
 for(const r of filtrados){
  const nome=String(porRegiao?(r['Região']??r.regiao??''):r.unidade_almoxarifado??'').trim();
  if(!nome)continue;
  const key=norm(nome);const item=grupos.get(key)||{nome,valor:0};
  item.valor+=num(r.valor_saldo_atual);grupos.set(key,item);
 }
 const lista=[...grupos.values()].sort((a,b)=>b.valor-a.valor);
 const total=filtrados.reduce((s,r)=>s+num(r.valor_saldo_atual),0);
 const contextoNovo={...contexto,periodos:[p],empresas:plano.empresas,regioes:plano.regioes,escopo:plano.escopo==='todos'?null:plano.escopo};
 const auditoria={fonte:'Memória autorizada do painel',interpretacao:'IA validada',periodo:p,empresasSolicitadas:plano.empresas,empresasResolvidas,regioes:plano.regioes,escopo:plano.escopo,registros:filtrados.length,operacao:plano.operacao};
 if(!lista.length)return {ok:false,texto:`Nenhum registro encontrado em ${periodoTexto(p)} para as unidades correspondentes ao escopo ${plano.escopo}.`};
 if(plano.operacao==='comparar' && lista.length<2)return {ok:false,texto:'Não existem duas unidades ou regiões distintas para realizar a comparação.'};
 let texto;
 if(plano.operacao==='ranking'){
  const limite=Math.max(1,Math.min(50,plano.limite));const top=lista.slice(0,limite);
  const soma=top.reduce((s,x)=>s+x.valor,0);
  texto=`### ${top.length===1?'Maior estoque':`Ranking das ${top.length} maiores ${porRegiao?'regiões':'unidades'}`} | ${periodoTexto(p)}\n\n`+
   tabela(['#',porRegiao?'Região':'Unidade','Valor','Participação'],top.map((x,i)=>[i+1,x.nome,moeda(x.valor),pct(total?100*x.valor/total:NaN)]))+
   `\n\n- **Soma do ranking:** ${moeda(soma)}.\n- **Participação no recorte:** ${pct(total?100*soma/total:NaN)}.\n- **Estoque total do recorte (referência):** ${moeda(total)}.`;
 }else if(plano.operacao==='comparar'){
  const maior=lista[0],menor=lista.at(-1),diferenca=maior.valor-menor.valor;
  texto=`### Comparação de estoque | ${periodoTexto(p)}\n\n`+
   tabela([porRegiao?'Região':'Unidade','Valor','Participação'],lista.map(x=>[x.nome,moeda(x.valor),pct(total?100*x.valor/total:NaN)]))+
   `\n\n- **Maior estoque:** ${maior.nome}.\n- **Diferença financeira (maior - menor):** ${moeda(diferenca)}.\n`+
   `- **Diferença percentual sobre o menor:** ${menor.valor? pct(100*diferenca/menor.valor):'Não aplicável (base zero)'}.\n- **Total combinado:** ${moeda(total)}.`;
 }else{
  texto=`### Estoque por ${porRegiao?'região':'unidade'} | ${periodoTexto(p)}\n\n`+
   tabela([porRegiao?'Região':'Unidade','Valor'],lista.map(x=>[x.nome,moeda(x.valor)]))+
   `\n\n- **Total consolidado:** ${moeda(total)}.\n- **Registros considerados:** ${inteiro(filtrados.length)}.`;
 }
 return {ok:true,texto,contexto:contextoNovo,auditoria};
}
