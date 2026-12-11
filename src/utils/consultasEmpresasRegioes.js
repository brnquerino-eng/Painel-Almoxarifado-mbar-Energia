import { criarCatalogoInteligente, normalizarBusca } from './catalogoInteligente';

const norm = normalizarBusca;
const numero = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const moeda = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const inteiro = v => new Intl.NumberFormat('pt-BR').format(v);
const porcentagem = v => Number.isFinite(v) ? `${v.toFixed(2).replace('.', ',')}%` : 'Não aplicável';
const periodoTexto = p => `${String(p.mes).padStart(2, '0')}/${p.ano}`;
const periodoChave = p => `${p.ano}-${String(p.mes).padStart(2, '0')}`;
const limparCelula = v => String(v ?? '').replace(/\|/g, '/').replace(/[\r\n]+/g, ' ');
const tabela = (colunas, linhas) => `| ${colunas.join(' | ')} |\n| ${colunas.map(() => ':---').join(' | ')} |\n${linhas.map(l => `| ${l.map(limparCelula).join(' | ')} |`).join('\n')}`;

function identificarNomes(pergunta, opcoes) {
  const texto = norm(pergunta);
  const achados = [];
  for (const nome of [...opcoes].sort((a,b) => norm(b).length - norm(a).length)) {
    const busca = norm(nome);
    const pos = texto.indexOf(busca);
    if (pos < 0) continue;
    const antes = texto[pos - 1] || ' ';
    const depois = texto[pos + busca.length] || ' ';
    if (/[A-Z0-9]/.test(antes) || /[A-Z0-9]/.test(depois)) continue;
    if (!achados.some(a => norm(a).includes(busca))) achados.push(nome);
  }
  return achados.filter(a => !achados.some(b => a !== b && norm(b).includes(norm(a))));
}

function extrairPeriodo(pergunta, contexto, catalogo) {
  const t = norm(pergunta);
  const nomeMes = { JANEIRO:1, FEVEREIRO:2, MARCO:3, ABRIL:4, MAIO:5, JUNHO:6, JULHO:7, AGOSTO:8, SETEMBRO:9, OUTUBRO:10, NOVEMBRO:11, DEZEMBRO:12 };
  const barra = t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
  if (barra) return { ano:Number(barra[2]), mes:Number(barra[1]) };
  const anoExplicito = t.match(/\b(20\d{2})\b/);
  const nome = t.match(/\b(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\b/);
  if (anoExplicito && !nome) return { erro:'Informe também o mês. O saldo de estoque representa um fechamento, não a soma do ano.' };
  if (nome) return { ano:anoExplicito ? Number(anoExplicito[1]) : (contexto.periodos?.at(-1)?.ano ?? catalogo.periodos.at(-1)?.ano), mes:nomeMes[nome[1]] };
  return contexto.periodos?.at(-1) ?? catalogo.periodos.at(-1) ?? { erro:'Nenhum fechamento disponível.' };
}

function totalizarPor(rows, campo) {
  const mapa = new Map();
  for (const r of rows) {
    const nome = String(campo(r) ?? '').trim();
    if (!nome) continue;
    const k = norm(nome);
    const x = mapa.get(k) ?? { nome, valor:0, registros:0 };
    x.valor += numero(r.valor_saldo_atual);
    x.registros++;
    mapa.set(k, x);
  }
  return [...mapa.values()];
}

function detectarQuantidade(t) {
  const nomes = { UM:1, UMA:1, DOIS:2, DUAS:2, TRES:3, QUATRO:4, CINCO:5, SEIS:6, SETE:7, OITO:8, NOVE:9, DEZ:10 };
  const algarismo = t.match(/\b(\d{1,2})\s+(?:MAIORES|MENORES|UNIDADES|EMPRESAS|REGIOES)\b/);
  if (algarismo) return Math.max(1, Math.min(50, Number(algarismo[1])));
  const escrito = t.match(/\b(UM|UMA|DOIS|DUAS|TRES|QUATRO|CINCO|SEIS|SETE|OITO|NOVE|DEZ)\s+(?:MAIORES|MENORES|UNIDADES|EMPRESAS|REGIOES)\b/);
  return escrito ? nomes[escrito[1]] : /\bQUAL\b/.test(t) ? 1 : 10;
}

export function consultarEmpresasRegioes(dados, pergunta, contexto = {}) {
  if (!Array.isArray(dados) || !dados.length) return null;
  const t = norm(pergunta);
  const catalogo = criarCatalogoInteligente(dados);
  const empresasMencionadas = identificarNomes(pergunta, catalogo.empresas);
  const regioesMencionadas = identificarNomes(pergunta, catalogo.regioes);
  const mencionaEmpresa = /\b(UNIDADE|UNIDADES|USINA|USINAS|EMPRESA|EMPRESAS)\b/.test(t);
  const mencionaRegiao = /\b(REGIAO|REGIOES)\b/.test(t);
  if (!empresasMencionadas.length && !regioesMencionadas.length && !mencionaEmpresa && !mencionaRegiao) return null;
  if (/\b(CONSUMO|COMPRAS|INVENTARIO|INVENTARIOS|CRITICO|CRITICOS|INSUMO|INSUMOS|OBSOLETO|OBSOLETOS|OBRA|OBRAS)\b/.test(t)) {
    return { ok:false, texto:'Esta combinação com outro indicador ainda não está habilitada. Não vou apresentar saldo como se fosse consumo ou outro indicador.' };
  }
  const periodo = extrairPeriodo(pergunta, contexto, catalogo);
  if (periodo.erro) return { ok:false, texto:periodo.erro };
  if (!catalogo.periodos.some(p => periodoChave(p) === periodoChave(periodo))) return { ok:false, texto:`O fechamento ${periodoTexto(periodo)} não está disponível.` };

  const comparar = /\b(COMPARE|COMPARAR|COMPARACAO|VERSUS|VS)\b/.test(t);
  const maior = /\b(MAIOR|MAIORES|TOP|RANKING|LIDERA)\b/.test(t);
  const menor = /\b(MENOR|MENORES)\b/.test(t);
  const ranking = maior || menor;
  const escopo = /\b(ATIVA|ATIVAS)\b/.test(t) ? 'ativas' : /\b(GERENCIAL|GERENCIAIS)\b/.test(t) ? 'gerenciais' : contexto.escopo ?? null;
  // Ao citar explicitamente empresas, não herdar uma região anterior (e vice-versa).
  const empresas = empresasMencionadas.length ? empresasMencionadas : (!ranking && !regioesMencionadas.length && !mencionaRegiao ? contexto.empresas ?? [] : []);
  const regioes = regioesMencionadas.length ? regioesMencionadas : (!ranking && !empresasMencionadas.length && !mencionaEmpresa ? contexto.regioes ?? [] : []);
  if (comparar && empresas.length + regioes.length < 2) return { ok:false, texto:'Para comparar, informe duas ou mais empresas ou regiões.' };
  if (mencionaRegiao && !ranking && !regioes.length && !empresas.length) return { ok:false, texto:'Informe qual região deseja consultar.' };
  const mesRows = dados.filter(r => Number(r.ano_referencia) === periodo.ano && Number(r.mes_referencia) === periodo.mes);
  const recorte = mesRows.filter(r => {
    const unidade = norm(r.unidade_almoxarifado);
    if (escopo === 'ativas' && unidade.includes('GERENCIAL')) return false;
    if (escopo === 'gerenciais' && !unidade.includes('GERENCIAL')) return false;
    if (empresas.length && !empresas.some(e => norm(e) === unidade)) return false;
    if (regioes.length && !regioes.some(e => norm(e) === norm(r['Região'] ?? r.regiao))) return false;
    return true;
  });
  const porRegiao = !!(regioes.length || mencionaRegiao) && !empresas.length && !mencionaEmpresa;
  const grupos = totalizarPor(recorte, r => porRegiao ? (r['Região'] ?? r.regiao) : r.unidade_almoxarifado)
    .sort((a,b) => menor ? a.valor-b.valor : b.valor-a.valor);
  const totalRecorte = recorte.reduce((s,r) => s+numero(r.valor_saldo_atual),0);
  const totalAutorizado = mesRows.reduce((s,r) => s+numero(r.valor_saldo_atual),0);
  const contextoNovo = { ...contexto, periodos:[periodo], empresas, regioes, escopo };
  const auditoria = { fonte:'Memória autorizada do painel', periodo, empresas, regioes, escopo, registros:recorte.length, metodologia:'Soma de valor_saldo_atual por unidade/região no fechamento informado.' };
  if (!grupos.length) return { ok:false, texto:'Não foram encontrados registros para esses filtros e período.' };

  if (comparar) {
    const maiorGrupo = [...grupos].sort((a,b)=>b.valor-a.valor)[0];
    const menorGrupo = [...grupos].sort((a,b)=>a.valor-b.valor)[0];
    const diferenca = maiorGrupo.valor - menorGrupo.valor;
    const variacao = menorGrupo.valor === 0 ? null : 100*diferenca/menorGrupo.valor;
    const texto = `### Comparativo de estoque | ${periodoTexto(periodo)}\n\n`+
      tabela(['Unidade / Região','Valor do estoque','Participação no comparativo'],grupos.map(g=>[g.nome,moeda(g.valor),porcentagem(totalRecorte ? 100*g.valor/totalRecorte : NaN)]))+
      `\n\n**Maior estoque:** ${maiorGrupo.nome} (${moeda(maiorGrupo.valor)}).\n`+
      `- **Diferença entre maior e menor:** ${moeda(diferenca)}.\n`+
      `- **Diferença percentual em relação ao menor:** ${variacao === null ? 'Não aplicável (base zero)' : porcentagem(variacao)}.\n`+
      `- **Relação entre maior e menor:** ${menorGrupo.valor === 0 ? 'Não aplicável' : `${(maiorGrupo.valor/menorGrupo.valor).toFixed(2).replace('.', ',')} vezes`}.\n`+
      `- **Total combinado:** ${moeda(totalRecorte)}.\n\n`+
      `**Base:** ${inteiro(recorte.length)} registros; ${empresas.join(', ') || regioes.join(', ')}.`;
    return { ok:true, texto, contexto:contextoNovo, auditoria:{...auditoria, operacao:'comparacao'} };
  }
  if (ranking) {
    const limite = detectarQuantidade(t);
    const selecionados = grupos.slice(0,limite);
    const somaRanking = selecionados.reduce((s,g)=>s+g.valor,0);
    const participacao = totalRecorte ? 100*somaRanking/totalRecorte : NaN;
    const titulo = selecionados.length === 1 ? `${menor ? 'Menor' : 'Maior'} estoque por ${porRegiao?'região':'unidade'}` : `Ranking das ${selecionados.length} ${menor?'menores':'maiores'} ${porRegiao?'regiões':'unidades'}`;
    const texto = `### ${titulo} | ${periodoTexto(periodo)}\n\n`+
      (selecionados.length === 1 ? `**${selecionados[0].nome}: ${moeda(selecionados[0].valor)}**\n\n` : '')+
      tabela(['#',porRegiao?'Região':'Unidade','Valor','Participação no estoque do recorte'],selecionados.map((g,i)=>[i+1,g.nome,moeda(g.valor),porcentagem(totalRecorte?100*g.valor/totalRecorte:NaN)]))+
      `\n\n- **Soma ${selecionados.length===1?'da unidade apresentada':'das unidades apresentadas'}:** ${moeda(somaRanking)}.\n`+
      `- **Participação no estoque do recorte:** ${porcentagem(participacao)}.\n`+
      `- **Estoque total do recorte, apenas como referência:** ${moeda(totalRecorte)}.\n\n`+
      `**Período:** ${periodoTexto(periodo)}. **Escopo:** ${escopo || 'Todas as unidades autorizadas'}.`;
    return { ok:true, texto, contexto:contextoNovo, auditoria:{...auditoria, operacao:'ranking', limite, somaRanking} };
  }
  const texto = `### Estoque por ${porRegiao?'região':'empresa'} | ${periodoTexto(periodo)}\n\n`+
    tabela([porRegiao?'Região':'Unidade','Valor','Participação no total selecionado'],grupos.map(g=>[g.nome,moeda(g.valor),porcentagem(totalRecorte?100*g.valor/totalRecorte:NaN)]))+
    `\n\n- **Total consolidado das unidades selecionadas:** ${moeda(totalRecorte)}.\n`+
    `- **Participação no estoque autorizado do mês:** ${porcentagem(totalAutorizado?100*totalRecorte/totalAutorizado:NaN)}.\n`+
    `- **Registros considerados:** ${inteiro(recorte.length)}.`;
  return { ok:true, texto, contexto:contextoNovo, auditoria:{...auditoria, operacao:'consolidacao'} };
}
