// Analises de fechamentos mensais. Nunca soma saldos de meses diferentes.
const n=v=>{const x=Number(v);return Number.isFinite(x)?x:0};
const brl=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const pct=v=>Number.isFinite(v)?`${v.toFixed(2).replace('.',',')}%`:'Não aplicável';
const label=p=>`${String(p.mes).padStart(2,'0')}/${p.ano}`;
const key=p=>`${p.ano}-${String(p.mes).padStart(2,'0')}`;
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const tabela=(cab,rows)=>`| ${cab.join(' | ')} |\n| ${cab.map(()=>':---').join(' | ')} |\n${rows.map(row=>`| ${row.join(' | ')} |`).join('\n')}`;
export function analisarFechamentos(dados,periodos,filtros={},operacao='comparar',limite=12){
 if(!Array.isArray(dados)||!dados.length||!Array.isArray(periodos)||!periodos.length)return {ok:false,texto:'Sem dados ou períodos válidos.'};
 const todos=new Set(dados.map(r=>key({ano:Number(r.ano_referencia),mes:Number(r.mes_referencia)})));
 const unicos=[...new Map(periodos.map(p=>[key(p),p])).values()].sort((a,b)=>a.ano-b.ano||a.mes-b.mes);
 const ausentes=unicos.filter(p=>!todos.has(key(p)));
 if(ausentes.length)return {ok:false,texto:`Fechamentos não disponíveis: ${ausentes.map(label).join(', ')}. Não serão tratados como saldo zero.`};
 const serie=unicos.map(p=>{
  const linhas=dados.filter(r=>Number(r.ano_referencia)===p.ano&&Number(r.mes_referencia)===p.mes&&
    (filtros.escopo!=='ativas'||!norm(r.unidade_almoxarifado).includes('GERENCIAL'))&&
    (filtros.escopo!=='gerenciais'||norm(r.unidade_almoxarifado).includes('GERENCIAL'))&&
    (!filtros.empresas?.length||filtros.empresas.some(x=>norm(x)===norm(r.unidade_almoxarifado)))&&
    (!filtros.regioes?.length||filtros.regioes.some(x=>norm(x)===norm(r['Região']??r.regiao))));
  return {periodo:p,valor:linhas.reduce((s,r)=>s+n(r.valor_saldo_atual),0),registros:linhas.length};
 });
 const auditoria={fonte:'Memória autorizada do painel',periodos:unicos,filtros,operacao,metodologia:'Soma de valor_saldo_atual por fechamento; não soma saldos entre meses.'};
 let texto;
 if(operacao==='comparar'){
  if(serie.length!==2)return {ok:false,texto:'A comparação exige dois fechamentos distintos.'};
  const [a,b]=serie;const diff=b.valor-a.valor;
  texto=`### Comparativo de estoque | ${label(a.periodo)} x ${label(b.periodo)}\n\n`+
   tabela(['Indicador',label(a.periodo),label(b.periodo)],[['Valor do estoque',brl(a.valor),brl(b.valor)],['Registros',a.registros,b.registros]])+
   `\n\n- **Variação financeira:** ${brl(diff)}.\n- **Variação percentual:** ${a.valor===0?'Não aplicável (base zero)':pct(100*diff/a.valor)}.`;
 }else if(operacao==='ranking_temporal'){
  const sorted=[...serie].sort((a,b)=>filtros.ordem==='menor'?a.valor-b.valor:b.valor-a.valor);
  const top=sorted.slice(0,Math.max(1,Math.min(24,limite)));
  texto=`### ${filtros.ordem==='menor'?'Menor':'Maior'} estoque entre os fechamentos disponíveis\n\n`+
   tabela(['#','Fechamento','Valor'],top.map((x,i)=>[i+1,label(x.periodo),brl(x.valor)]))+
   `\n\n**Meses avaliados:** ${serie.length}. Não foram somados saldos de meses diferentes.`;
 }else if(operacao==='media'){
  const media=serie.reduce((s,x)=>s+x.valor,0)/serie.length;
  texto=`### Média dos fechamentos\n\n**Média mensal:** ${brl(media)}.\n\n**Meses avaliados:** ${serie.length}.`;
 }else{
  texto=`### Evolução mensal do estoque\n\n`+tabela(['Fechamento','Valor','Variação sobre o mês anterior'],serie.map((x,i)=>[label(x.periodo),brl(x.valor),i===0?'Base inicial':serie[i-1].valor===0?'Não aplicável':pct(100*(x.valor-serie[i-1].valor)/serie[i-1].valor)]));
 }
 return {ok:true,texto,contexto:{periodos:unicos,escopo:filtros.escopo||null,empresas:filtros.empresas||[],regioes:filtros.regioes||[]},auditoria};
}
