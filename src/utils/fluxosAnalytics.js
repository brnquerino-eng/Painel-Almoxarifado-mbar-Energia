// Analises deterministicas de compras e consumo na memoria do painel.
// Consumo bruto segue a regra atual da Visao Geral: soma de ABS por registro.
const numero = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const chave = r => `${Number(r.ano_referencia)}-${String(Number(r.mes_referencia)).padStart(2,'0')}`;
const normal = v => String(v ?? '').trim().toUpperCase();
const normalBusca = v => normal(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const rotulo = p => `${String(p.mes).padStart(2,'0')}/${p.ano}`;
const moeda = v => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const pct = v => Number.isFinite(v) ? `${v.toFixed(2).replace('.',',')}%` : 'Não aplicável';
const periodoOk = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes>=1 && p.mes<=12;
const campo = (r,k) => numero(r[k]);
const contemNome = (texto,nome) => {
  const t=normalBusca(texto), n=normalBusca(nome);
  if(!n)return false;
  const i=t.indexOf(n);
  return i>=0 && !/[A-Z0-9]/.test(t[i-1]||' ') && !/[A-Z0-9]/.test(t[i+n.length]||' ');
};
function unidadesCitadas(dados,pergunta){
  const nomes=[...new Map(dados.map(r=>String(r.unidade_almoxarifado??'').trim()).filter(Boolean).map(n=>[normalBusca(n),n])).values()];
  // Maior nome primeiro evita que "Cuiabá" capture "Cuiabá II" ou "Cuiabá Gerencial".
  const candidatos=nomes.filter(n=>contemNome(pergunta,n)).sort((a,b)=>b.length-a.length);
  return candidatos.filter(n=>!candidatos.some(outro=>outro!==n && normalBusca(outro).startsWith(normalBusca(n)+' ') && contemNome(pergunta,outro)));
}
function selecao(dados, periodos, filtros) {
  if (!Array.isArray(dados) || !dados.length) return {erro:'Base de estoque indisponível.'};
  if (!periodos?.length || periodos.some(p=>!periodoOk(p))) return {erro:'Informe um período válido.'};
  const existentes = new Set(dados.map(chave));
  const ausentes = periodos.filter(p=>!existentes.has(`${p.ano}-${String(p.mes).padStart(2,'0')}`));
  if (ausentes.length) return {erro:`Período(s) sem registros na memória: ${ausentes.map(rotulo).join(', ')}.`};
  const ps = new Set(periodos.map(p=>`${p.ano}-${String(p.mes).padStart(2,'0')}`));
  const unidades = filtros.unidades?.length ? new Set(filtros.unidades.map(normalBusca)) : null;
  const rows = dados.filter(r=> {
    if (!ps.has(chave(r))) return false;
    const u=normalBusca(r.unidade_almoxarifado);
    if (unidades && !unidades.has(u)) return false;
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
  if(!Array.isArray(dados)||!dados.length)return {ok:false,texto:'Base de estoque indisponível.'};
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
  const citadas=unidadesCitadas(dados,pergunta);
  const pedeComparacao=/\b(compare|comparar|comparacao|versus)\b/.test(t);
  const escopoExplicito=/\b(ativas|ativa|operacionais|sem gerenciais)\b/.test(t)?'ativas':/\b(gerenciais|gerencial)\b/.test(t)?'gerenciais':null;
  const coletiva=/\b(todas|todos|total das unidades|total das gerenciais|total das ativas)\b/.test(t);
  const continua=/^(e\s|agora\b|somente\b|apenas\b)/.test(t);
  // Filtros herdados apenas em continuacoes sem novas entidades ou escopo coletivo.
  const filtroAtual=escopoExplicito || (citadas.length||coletiva||!continua?null:contexto.escopo||null);
  const unidades=citadas.length?citadas:(continua&&!coletiva&&!escopoExplicito?contexto.empresas||[]:[]);
  if(pedeComparacao && unidades.length!==2)return {ok:false,texto:'Para comparar consumo ou compras, preciso identificar exatamente duas unidades autorizadas. Informe os nomes completos.'};
  const filtros={escopo:filtroAtual,unidades};
  const s=selecao(dados,periodos,filtros);
  if(s.erro)return {ok:false,texto:s.erro};
  if(unidades.length && unidades.some(u=>!s.rows.some(r=>normalBusca(r.unidade_almoxarifado)===normalBusca(u))))
    return {ok:false,texto:'Uma ou mais unidades solicitadas não possuem registros nesse fechamento.'};
  const compra=/\b(compr\w*|entrada\w*)\b/.test(t);
  const consumo=/\b(consum\w*|saida\w*)\b/.test(t);
  const tipo=compra&&!consumo?'compras':'consumo';
  const rank=/\b(mais|maior|maiores|ranking|top|quais)\b/.test(t);
  const porUnidade=/\b(unidade|unidades|usina|usinas)\b/.test(t);
  const porProduto=/\b(item|itens|material|materiais|produto|produtos)\b/.test(t);
  const contextoNovo={...contexto,periodos,escopo:filtroAtual,empresas:unidades,indicador:tipo==='compras'?'compras':'consumo'};
  const auditoria={fonte:'Memória autorizada do painel',periodos,filtros,registros:s.rows.length,metodologia:'Consumo bruto = soma do valor absoluto das saídas internas por registro; compras = soma das entradas de compras.'};
  if(pedeComparacao){
    if(periodos.length!==1)return {ok:false,texto:'A comparação local entre unidades exige um único fechamento.'};
    const linhas=unidades.map(u=>({unidade:u,valor:totais(s.rows.filter(r=>normalBusca(r.unidade_almoxarifado)===normalBusca(u)))[tipo==='compras'?'compras':'consumo']})).sort((a,b)=>b.valor-a.valor);
    const [maior,menor]=linhas, soma=linhas.reduce((a,r)=>a+r.valor,0), diff=maior.valor-menor.valor;
    const texto=`### Comparação de ${tipo==='compras'?'compras':'consumo bruto'} (${periodos.map(rotulo).join(', ')})\n\n`+
      tabela(linhas,['Unidade','Valor','Participação'],r=>[r.unidade,moeda(r.valor),pct(soma?100*r.valor/soma:NaN)])+
      `\n\n- **Maior valor:** ${maior.unidade}.\n- **Diferença financeira:** ${moeda(diff)}.\n- **Diferença percentual sobre o menor:** ${menor.valor?pct(100*diff/menor.valor):'Não aplicável (base zero)'}.\n- **Total combinado:** ${moeda(soma)}.`;
    return {ok:true,texto,contexto:contextoNovo,auditoria};
  }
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
