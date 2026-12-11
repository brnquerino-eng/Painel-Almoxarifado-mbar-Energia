// Analises deterministicas de compras e consumo na memoria do painel.
// Consumo bruto segue a regra atual da Visao Geral: soma de ABS por registro.
const numero = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const chave = r => `${Number(r.ano_referencia)}-${String(Number(r.mes_referencia)).padStart(2,'0')}`;
const normal = v => String(v ?? '').trim().toUpperCase();
const rotulo = p => `${String(p.mes).padStart(2,'0')}/${p.ano}`;
const moeda = v => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const periodoOk = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes>=1 && p.mes<=12;
const campo = (r,k) => numero(r[k]);
function selecao(dados, periodos, filtros) {
  if (!Array.isArray(dados) || !dados.length) return {erro:'Base de estoque indisponível.'};
  if (!periodos?.length || periodos.some(p=>!periodoOk(p))) return {erro:'Informe um período válido.'};
  const existentes = new Set(dados.map(chave));
  const ausentes = periodos.filter(p=>!existentes.has(`${p.ano}-${String(p.mes).padStart(2,'0')}`));
  if (ausentes.length) return {erro:`Período(s) sem registros na memória: ${ausentes.map(rotulo).join(', ')}.`};
  const ps = new Set(periodos.map(p=>`${p.ano}-${String(p.mes).padStart(2,'0')}`));
  const rows = dados.filter(r=> {
    if (!ps.has(chave(r))) return false;
    const u=normal(r.unidade_almoxarifado);
    if (filtros.escopo==='ativas' && u.includes('GERENCIAL')) return false;
    if (filtros.escopo==='gerenciais' && !u.includes('GERENCIAL')) return false;
    return true;
  });
  return {rows};
}
function totais(rows) {
  return rows.reduce((a,r)=>{
    a.compras+=campo(r,'valor_entrada_compras');
    a.consumo+=Math.abs(campo(r,'valor_saida_cons_interno'));
    a.consumoLiquido+=campo(r,'valor_saida_cons_interno');
    a.registros++;
    return a;
  },{compras:0,consumo:0,consumoLiquido:0,registros:0});
}
function agrupamento(rows, por, tipo, limite=10) {
  const mapa=new Map();
  for(const r of rows){
    const codigo=normal(r.codigo_produto);
    const unidade=normal(r.unidade_almoxarifado) || 'SEM UNIDADE';
    const key=por==='unidade'?unidade:`${unidade}||${codigo}`;
    if(por==='produto' && !codigo) continue;
    const anterior=mapa.get(key)||{unidade,codigo,nome:r.nome_produto||'',valor:0,quantidade:0};
    anterior.valor+=tipo==='compras'?campo(r,'valor_entrada_compras'):Math.abs(campo(r,'valor_saida_cons_interno'));
    if(tipo==='compras') anterior.quantidade+=campo(r,'qtde_entrada_compras');
    mapa.set(key,anterior);
  }
  return [...mapa.values()].filter(r=>r.valor>0).sort((a,b)=>b.valor-a.valor).slice(0,Math.max(1,Math.min(50,limite)));
}
function tabela(rows, cabecalhos, extrair) {
  const escape = v => String(v??'').replace(/\|/g,'/').replace(/[\r\n]+/g,' ');
  return `| ${cabecalhos.join(' | ')} |\n| ${cabecalhos.map(()=>':---').join(' | ')} |\n`+rows.map(r=>`| ${extrair(r).map(escape).join(' | ')} |`).join('\n');
}
export function consultarFluxos(dados, pergunta, contexto={}) {
  const t=String(pergunta||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (!/\b(consum\w*|compr\w*|entrada\w*|saida\w*)\b/.test(t)) return null;
  if (/\b(inventari\w*|devoluc\w*|venda\w*|outras\b)\b/.test(t)) return {ok:false,texto:'Essa movimentação ainda não está habilitada.'};
  const meses={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
  const matches=[...t.matchAll(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/g)].map(m=>meses[m[1]]);
  const anoMatch=t.match(/\b(20\d{2})\b/);
  const anosDisponiveis=[...new Set(dados.map(r=>Number(r.ano_referencia)).filter(Number.isInteger))].sort((a,b)=>a-b);
  const ano=anoMatch?Number(anoMatch[1]):contexto.periodos?.at(-1)?.ano||anosDisponiveis.at(-1);
  const numericos=[...t.matchAll(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/g)].map(m=>({mes:Number(m[1]),ano:Number(m[2])}));
  let periodos=numericos.length?numericos:matches.map(mes=>({mes,ano}));
  const intervalo=t.match(/\b(?:de|entre)\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+(?:a|ate|e)\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/);
  if(intervalo){const ini=meses[intervalo[1]],fim=meses[intervalo[2]];if(ini>fim)return {ok:false,texto:'Para intervalos entre anos, informe os anos inicial e final.'};periodos=Array.from({length:fim-ini+1},(_,i)=>({mes:ini+i,ano}));}
  if(/\b(ano inteiro|acumulado do ano|durante o ano|em 20\d{2}|de 20\d{2})\b/.test(t) && !periodos.length) {
    periodos=[...new Set(dados.filter(r=>Number(r.ano_referencia)===ano).map(r=>Number(r.mes_referencia)))].filter(m=>m>=1&&m<=12).sort((a,b)=>a-b).map(mes=>({ano,mes}));
  }
  if(!periodos.length) periodos=contexto.periodos?.length?contexto.periodos:[...new Set(dados.map(chave))].sort().slice(-1).map(k=>({ano:Number(k.slice(0,4)),mes:Number(k.slice(5))}));
  const filtroAtual=/\b(ativas|ativa|operacionais|sem gerenciais)\b/.test(t)?'ativas':/\b(gerenciais|gerencial)\b/.test(t)?'gerenciais':contexto.escopo||null;
  const filtros={escopo:filtroAtual};
  const s=selecao(dados,periodos,filtros);
  if(s.erro)return {ok:false,texto:s.erro};
  const compra=/\b(compr\w*|entrada\w*)\b/.test(t);
  const consumo=/\b(consum\w*|saida\w*)\b/.test(t);
  const tipo=compra&&!consumo?'compras':'consumo';
  const rank=/\b(mais|maior|maiores|ranking|top|quais)\b/.test(t);
  const porUnidade=/\b(unidade|unidades|usina|usinas)\b/.test(t);
  const porProduto=/\b(item|itens|material|materiais|produto|produtos)\b/.test(t);
  const contextoNovo={...contexto,periodos,escopo:filtroAtual};
  const auditoria={fonte:'Memória autorizada do painel',periodos,filtros,registros:s.rows.length,metodologia:'Consumo bruto = soma do valor absoluto das saídas internas por registro; compras = soma das entradas de compras.'};
  if(rank && (porUnidade||porProduto)){
    const lista=agrupamento(s.rows,porUnidade?'unidade':'produto',tipo);
    const cols=porUnidade?['#','Unidade','Valor']:['#','Unidade','Código','Material','Valor'];
    const texto=`### Ranking de ${tipo} (${periodos.map(rotulo).join(', ')})\n\n`+(lista.length?tabela(lista.map((x,i)=>({...x,pos:i+1})),cols,r=>porUnidade?[r.pos,r.unidade,moeda(r.valor)]:[r.pos,r.unidade,r.codigo,r.nome,moeda(r.valor)]):'Nenhuma movimentação encontrada.')+`\n\n**Registros considerados:** ${inteiro(s.rows.length)}.`;
    return {ok:true,texto,contexto:contextoNovo,auditoria};
  }
  const porMes=periodos.map(p=>({periodo:rotulo(p),...totais(s.rows.filter(r=>chave(r)===`${p.ano}-${String(p.mes).padStart(2,'0')}`))}));
  const total=totais(s.rows);
  const texto=`### Compras e consumo (${periodos.map(rotulo).join(', ')})\n\n`+
    (periodos.length>1?tabela(porMes,['Mês','Compras','Consumo bruto','Registros'],r=>[r.periodo,moeda(r.compras),moeda(r.consumo),inteiro(r.registros)])+'\n\n':'')+
    `- **Compras:** ${moeda(total.compras)}\n- **Consumo bruto:** ${moeda(total.consumo)}\n- **Registros:** ${inteiro(total.registros)}\n\n`+
    `**Metodologia:** consumo bruto soma os valores absolutos de saídas internas, conforme a Visão Geral. Não representa consumo líquido.`;
  return {ok:true,texto,contexto:contextoNovo,auditoria};
}
