// Fase 3: classificacoes do estoque, reutilizando as regras da Visao Geral.
import { aplicarLentesIndependentes } from '../hooks/useVisaoGeralData';

const num = v => { const n=Number(v); return Number.isFinite(n)?n:0; };
const norm = v => String(v??'').trim().toUpperCase();
const moeda = v => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const periodoTexto = p => `${String(p.mes).padStart(2,'0')}/${p.ano}`;
const periodoChave = p => `${p.ano}-${String(p.mes).padStart(2,'0')}`;
const grupos = {critico:'Crítico',criticos:'Crítico',obsoleto:'Obsoleto',obsoletos:'Obsoleto',insumo:'Insumo',insumos:'Insumo',obra:'Obra',obras:'Obra',operacional:'Operacional',operacionais:'Operacional'};
const bandeira = {'Crítico':'_isCritico','Obsoleto':'_isObsoleto','Insumo':'_isInsumo','Obra':'_isObra','Operacional':'_isOperacional'};
const semAcento = t => String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const tabela = (cab, linhas) => `| ${cab.join(' | ')} |\n| ${cab.map(()=>':---').join(' | ')} |\n`+linhas.map(l=>`| ${l.map(x=>String(x).replace(/\|/g,'/').replace(/[\r\n]+/g,' ')).join(' | ')} |`).join('\n');

export function consultarClassificacoes(dados, pergunta, contexto={}) {
 const texto=semAcento(pergunta);
 const termos=[...texto.matchAll(/\b(criticos?|obsoletos?|insumos?|obras?|operacionais?)\b/g)].map(m=>grupos[m[1]]);
 const solicitadas=[...new Set(termos)];
 const pedeCategorias=/\b(categorias|classificacoes|distribuicao|composicao|exposicao)\b/.test(texto);
 if(!solicitadas.length && !pedeCategorias) return null;
 if(!Array.isArray(dados)||!dados.length) return {ok:false,texto:'A base de estoque não está disponível.'};
 const ultimo=[...new Set(dados.map(r=>`${Number(r.ano_referencia)}-${String(Number(r.mes_referencia)).padStart(2,'0')}`))].sort().at(-1);
 const [anoUlt,mesUlt]=(ultimo||'0-0').split('-').map(Number);
 const anoMatch=texto.match(/\b(20\d{2})\b/);
 const ano=anoMatch?Number(anoMatch[1]):contexto.periodos?.at(-1)?.ano||anoUlt;
 const nomes={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
 const meses=[...texto.matchAll(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/g)].map(m=>nomes[m[1]]);
 const numMes=[...texto.matchAll(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/g)].map(m=>({mes:Number(m[1]),ano:Number(m[2])}));
 let periodos=numMes.length?numMes:meses.map(mes=>({ano,mes}));
 if(!periodos.length) periodos=contexto.periodos?.length?contexto.periodos:[{ano:anoUlt,mes:mesUlt}];
 if(/\b(ano inteiro|acumulado|media anual)\b/.test(texto)) return {ok:false,texto:'Para saldo de estoque anual, especifique um fechamento ou solicite a evolução mensal.'};
 const escopo=/\b(ativas|ativa|sem gerenciais)\b/.test(texto)?'ativas':/\b(gerenciais|gerencial)\b/.test(texto)?'gerenciais':contexto.escopo||null;
 const disponiveis=new Set(dados.map(r=>`${Number(r.ano_referencia)}-${String(Number(r.mes_referencia)).padStart(2,'0')}`));
 const faltantes=periodos.filter(p=>!disponiveis.has(periodoChave(p)));
 if(faltantes.length) return {ok:false,texto:`Sem registros para: ${faltantes.map(periodoTexto).join(', ')}.`};
 const tipos=solicitadas.length?solicitadas:pedeCategorias?Object.values(grupos).filter((v,i,a)=>a.indexOf(v)===i):[];
 const all = dados.map(original=>aplicarLentesIndependentes({...original}));
 const linhas=[];
 for(const p of periodos){
  const base=all.filter(r=>Number(r.ano_referencia)===p.ano && Number(r.mes_referencia)===p.mes && (escopo!=='ativas'||!norm(r.unidade_almoxarifado).includes('GERENCIAL')) && (escopo!=='gerenciais'||norm(r.unidade_almoxarifado).includes('GERENCIAL')));
  const valorTotal=base.reduce((s,r)=>s+num(r.valor_saldo_atual),0);
  for(const tipo of tipos){
   const selecionados=base.filter(r=>Boolean(r[bandeira[tipo]]));
   linhas.push({periodo:p,tipo,valor:selecionados.reduce((s,r)=>s+num(r.valor_saldo_atual),0),registros:selecionados.length,valorTotal});
  }
 }
 const ranking=/\b(ranking|maiores|maior|top|por unidade|por usina)\b/.test(texto);
 let resposta='';
 if(ranking && periodos.length===1 && tipos.length===1){
  const p=periodos[0],tipo=tipos[0],mapa=new Map();
  for(const r of all){
   if(Number(r.ano_referencia)!==p.ano||Number(r.mes_referencia)!==p.mes||!r[bandeira[tipo]])continue;
   const u=norm(r.unidade_almoxarifado);
   if(escopo==='ativas'&&u.includes('GERENCIAL'))continue;
   if(escopo==='gerenciais'&&!u.includes('GERENCIAL'))continue;
   mapa.set(u,(mapa.get(u)||0)+num(r.valor_saldo_atual));
  }
  const top=[...mapa].sort((a,b)=>b[1]-a[1]).slice(0,10);
  resposta=`### Ranking de ${tipo} em ${periodoTexto(p)}\n\n`+(top.length?tabela(['#','Unidade','Valor'],top.map(([u,v],i)=>[i+1,u,moeda(v)])):'Nenhuma unidade encontrada.');
 } else {
  resposta=`### Classificações do estoque\n\n`+tabela(['Mês','Classificação','Valor','Registros','% do estoque'],linhas.map(r=>[periodoTexto(r.periodo),r.tipo,moeda(r.valor),inteiro(r.registros),r.valorTotal===0?'N/A':`${(100*r.valor/r.valorTotal).toFixed(2).replace('.',',')}%`]));
 }
 resposta+=`\n\n**Escopo:** ${escopo||'Todas as unidades autorizadas'}.\n\n**Nota:** As classificações são independentes e podem se sobrepor. Não some as categorias para obter o estoque total.`;
 return {ok:true,texto:resposta,contexto:{...contexto,periodos,escopo,tipos},auditoria:{fonte:'Memória autorizada do painel',periodos,escopo,tipos,metodologia:'Mesmas lentes de classificação utilizadas na Visão Geral; valores por fechamento mensal.'}};
}
