// Interpretador conservador para consultas de estoque.
// Nao executa SQL nem calcula valores. Perguntas nao suportadas sao sinalizadas.
const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nomes = { janeiro:1, fevereiro:2, marco:3, abril:4, maio:5, junho:6, julho:7, agosto:8, setembro:9, outubro:10, novembro:11, dezembro:12 };
const abreviacoes = { jan:1, fev:2, mar:3, abr:4, mai:5, jun:6, jul:7, ago:8, set:9, out:10, nov:11, dez:12 };
const mesNumero = (s) => nomes[s] || abreviacoes[s] || (/^\d{1,2}$/.test(s) ? Number(s) : null);
const valido = (p) => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes >= 1 && p.mes <= 12;
const anterior = ({ano, mes}) => mes === 1 ? {ano:ano-1, mes:12} : {ano, mes:mes-1};

export function interpretarPergunta(pergunta, contexto = {}, ultimoDisponivel = null) {
  const texto = normalizar(pergunta).trim();
  if (!texto) return { ok:false, motivo:'Digite uma pergunta.' };
  // Captura pares mês/ano, inclusive o MESMO mês em anos diferentes.
 const pares = [...texto.matchAll(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s+(?:de\s+)?(20\d{2})\b/g)]
   .map(m => ({mes:mesNumero(m[1]),ano:Number(m[2])}));
 const barras = [...texto.matchAll(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/g)]
   .map(m => ({mes:Number(m[1]),ano:Number(m[2])}));
 const explicitos = [...new Map([...pares,...barras].map(p=>[`${p.ano}-${p.mes}`,p])).values()];
 const perguntaTemporal = /\b(qual mes|que mes|maior estoque|menor estoque|maior valor|menor valor|media mensal|evolucao mensal)\b/.test(texto);
 const anoIsolado = texto.match(/\b(20\d{2})\b/);
 if (perguntaTemporal && anoIsolado && !explicitos.length) {
   return {ok:true,operacao:'analiseTemporal',ano:Number(anoIsolado[1]),
     tipo:/\b(menor)\b/.test(texto)?'menor':/\b(media)\b/.test(texto)?'media':/\b(evolucao)\b/.test(texto)?'evolucao':'maior',
     contexto:{...contexto}};
 }
 if (explicitos.length === 2 && /\b(compare|comparar|comparacao|e\s+novembro|versus)\b/.test(texto)) {
   const ordenados=explicitos.sort((a,b)=>a.ano-b.ano||a.mes-b.mes);
   return {ok:true,operacao:'compararFechamentos',periodos:ordenados,
     filtros:{escopo:contexto.escopo||null,tipos:contexto.tipos||[]},
     contexto:{...contexto,periodos:ordenados}};
 }
 if (/\b(compare|comparar)\b/.test(texto) && explicitos.length===1 && contexto.periodos?.length===1) {
   const ps=[contexto.periodos[0],explicitos[0]].sort((a,b)=>a.ano-b.ano||a.mes-b.mes);
   if (ps[0].ano!==ps[1].ano||ps[0].mes!==ps[1].mes)
     return {ok:true,operacao:'compararFechamentos',periodos:ps,
       filtros:{escopo:contexto.escopo||null,tipos:contexto.tipos||[]},contexto:{...contexto,periodos:ps}};
 }
 const anoExplicito = texto.match(/\b(20\d{2})\b/);
  const ano = anoExplicito ? Number(anoExplicito[1]) : (contexto.periodos?.at(-1)?.ano || ultimoDisponivel?.ano);
  const periodos = [];
  const adicionar = (mes, anoPeriodo = ano) => {
    const p = { ano:Number(anoPeriodo), mes:Number(mes) };
    if (valido(p) && !periodos.some(x => x.ano === p.ano && x.mes === p.mes)) periodos.push(p);
  };
  for (const m of texto.matchAll(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/g)) adicionar(Number(m[1]), Number(m[2]));
  for (const m of texto.matchAll(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\b/g)) adicionar(mesNumero(m[1]));
  for (const m of texto.matchAll(/\bmes(?:es)?\s+(0?[1-9]|1[0-2])\b/g)) adicionar(Number(m[1]));
  // Lista numerica explicita: "meses 08, 09 e 10 de 2026".
  const lista = texto.match(/\bmeses\s+((?:0?[1-9]|1[0-2])(?:\s*(?:,|e)\s*(?:0?[1-9]|1[0-2]))+)/);
  if (lista) for (const m of lista[1].matchAll(/\d{1,2}/g)) adicionar(Number(m[0]));
  // Intervalos nomeados: "de janeiro a junho".
  const intervalo = texto.match(/\b(?:de|entre)\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+(?:a|ate|e)\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/);
  if (intervalo && ano) {
    const ini = mesNumero(intervalo[1]), fim = mesNumero(intervalo[2]);
    if (ini <= fim) for (let mes = ini; mes <= fim; mes++) adicionar(mes);
    else return { ok:false, motivo:'Intervalo entre anos diferentes: informe os anos de inicio e fim.' };
  }
  const mencionaAtual = /\b(atual|ultimo|ultima|recente|agora|hoje)\b/.test(texto);
  if (mencionaAtual && valido(ultimoDisponivel)) adicionar(ultimoDisponivel.mes, ultimoDisponivel.ano);
  if (/\b(mes anterior|mes passado)\b/.test(texto) && valido(ultimoDisponivel)) {
    const p = anterior(contexto.periodos?.at(-1) || ultimoDisponivel);
    adicionar(p.mes, p.ano);
  }
  const usaAnoInteiro = !!anoExplicito && periodos.length === 0 && /\b(ano|em|de|durante|202\d)\b/.test(texto);
  if (periodos.length === 0 && !usaAnoInteiro) {
    if (contexto.periodos?.length) periodos.push(...contexto.periodos);
    else if (valido(ultimoDisponivel)) periodos.push(ultimoDisponivel);
  }
  let escopo = contexto.escopo || null;
  if (/\b(ativas|ativa|operacionais|sem gerenciais|exceto gerenciais)\b/.test(texto)) escopo = 'ativas';
  if (/\b(gerenciais|gerencial)\b/.test(texto) && !/\b(sem|exceto)\s+(?:as\s+)?gerenciais\b/.test(texto)) escopo = 'gerenciais';
  if (/\b(todas as unidades|sem filtro de unidade|base completa)\b/.test(texto)) escopo = null;
  let tipos = contexto.tipos || [];
  const pedidos = [ ['critico', 'Crítico'], ['obsoleto', 'Obsoleto'], ['insumo', 'Insumo'], ['obra', 'Obra'], ['operacional', 'Operacional'] ];
  const encontrados = pedidos.filter(([chave]) => new RegExp(`\\b${chave}s?\\b`).test(texto)).map(([, rotulo]) => rotulo);
  if (encontrados.length) tipos = encontrados;
  if (/\b(todos os tipos|sem filtro de categoria)\b/.test(texto)) tipos = [];
  const comparacao = /\b(compare|comparar|comparativo|variacao|diferenca|crescimento|reducao|evolucao)\b/.test(texto);
  const ranking = /\b(ranking|top|maiores unidades|unidades com maior|por unidade)\b/.test(texto);
  const inventario = /\b(inventario|inventarios|acuracidade|divergencia fisica)\b/.test(texto);
  const consumo = /\b(consumo|consumiram|consumido|saida interna)\b/.test(texto);
  const compras = /\b(compras|comprado|entradas de compras)\b/.test(texto);
  if (inventario) return { ok:false, motivo:'Consulta de inventario ainda nao integrada ao motor analitico.' };
  if (consumo || compras) return { ok:false, motivo:'Consultas de fluxo serao habilitadas com regras especificas de acumulacao.' };
  if (usaAnoInteiro) return { ok:false, motivo:'Informe se deseja o ultimo fechamento, a media ou a evolucao mensal do ano.' };
  if (!periodos.length) return { ok:false, motivo:'Nao foi possivel identificar um periodo valido.' };
  if (comparacao && periodos.length !== 2) return { ok:false, motivo:'Para comparar, informe dois meses especificos.' };
  if (ranking && periodos.length !== 1) return { ok:false, motivo:'Para o ranking, informe um unico mes.' };
  // Uma pergunta que altera apenas o escopo mantém a última comparação.
 const somenteFiltro = /\b(ativas|ativa|gerenciais|gerencial|sem gerenciais|todas as unidades)\b/.test(texto)
   && !/\b(compare|comparar|ranking|maior|menor|consumo|compras|inventario)\b/.test(texto)
   && !explicitos.length && !anoExplicito && !/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/.test(texto);
 if (somenteFiltro && contexto.operacao === 'comparar' && contexto.periodos?.length === 2) {
   const ps = [...contexto.periodos].sort((a,b)=>a.ano-b.ano||a.mes-b.mes);
   return {ok:true,operacao:'compararFechamentos',periodos:ps,
     filtros:{escopo,tipos},contexto:{...contexto,periodos:ps,escopo,tipos,operacao:'comparar'}};
 }
 if (!comparacao && !ranking && periodos.length > 1) return { ok:false, motivo:'Para varios meses, solicite explicitamente uma comparacao.' };
  const operacao = comparacao ? 'compararFechamentos' : ranking ? 'rankingUnidades' : 'resumoFechamento';
  return { ok:true, operacao, periodos:comparacao ? periodos.sort((a,b) => a.ano-b.ano || a.mes-b.mes) : periodos,
    filtros:{escopo, tipos}, contexto:{periodos, escopo, tipos} };
}
