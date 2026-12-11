// Catálogo de dimensões disponíveis na memória autorizada do painel.
// Não acessa Supabase nem modifica registros. Nenhuma correspondência parcial
// é aplicada silenciosamente quando existem nomes ambíguos.

export function normalizarBusca(valor) {
    return String(valor ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
  }
  
  const texto = valor => String(valor ?? '').trim();
  const anoValido = valor => Number.isInteger(Number(valor)) && Number(valor) >= 2000 && Number(valor) <= 2100;
  const mesValido = valor => Number.isInteger(Number(valor)) && Number(valor) >= 1 && Number(valor) <= 12;
  
  function valoresDistintos(dados, extrair) {
    const mapa = new Map();
    for (const linha of dados) {
      const valor = texto(extrair(linha));
      const chave = normalizarBusca(valor);
      if (chave && !mapa.has(chave)) mapa.set(chave, valor);
    }
    return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  
  export function criarCatalogoInteligente(estoqueData = [], inventarioData = []) {
    const estoque = Array.isArray(estoqueData) ? estoqueData : [];
    const inventarios = Array.isArray(inventarioData) ? inventarioData : [];
    const empresas = valoresDistintos(estoque, r => r.unidade_almoxarifado);
    const regioes = valoresDistintos(estoque, r => r['Região'] ?? r.regiao);
    const segmentos = valoresDistintos(estoque, r => r['Segmento'] ?? r.segmento);
    const empresasInventario = valoresDistintos(inventarios, r => r.empresa_nome ?? r.unidade_almoxarifado);
    const regioesInventario = valoresDistintos(inventarios, r => r.regiao_empresa ?? r['Região']);
    const periodosSet = new Set();
    for (const linha of estoque) {
      if (anoValido(linha.ano_referencia) && mesValido(linha.mes_referencia)) {
        periodosSet.add(`${Number(linha.ano_referencia)}-${String(Number(linha.mes_referencia)).padStart(2, '0')}`);
      }
    }
    const periodos = [...periodosSet].sort().map(chave => {
      const [ano, mes] = chave.split('-').map(Number);
      return { ano, mes };
    });
    const empresasPorRegiao = {};
    const empresasPorSegmento = {};
    for (const linha of estoque) {
      const empresa = texto(linha.unidade_almoxarifado);
      if (!empresa) continue;
      for (const [destino, valor] of [
        [empresasPorRegiao, linha['Região'] ?? linha.regiao],
        [empresasPorSegmento, linha['Segmento'] ?? linha.segmento],
      ]) {
        const chave = normalizarBusca(valor);
        if (!chave) continue;
        if (!destino[chave]) destino[chave] = new Set();
        destino[chave].add(empresa);
      }
    }
    const finalizar = obj => Object.fromEntries(Object.entries(obj).map(([k, set]) =>
      [k, [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))]));
    return {
      empresas, regioes, segmentos, periodos,
      empresasInventario, regioesInventario,
      empresasPorRegiao: finalizar(empresasPorRegiao),
      empresasPorSegmento: finalizar(empresasPorSegmento),
      cobertura: {
        registrosEstoque: estoque.length,
        registrosInventario: inventarios.length,
        periodosEstoque: periodos.length,
      },
    };
  }
  
  // Só aceita correspondência exata ou uma correspondência parcial inequívoca.
  // Para 'Cuiabá', se houver 'Cuiabá' e 'Cuiabá Gerencial', vence a exata.
  // Para 'Cui', havendo ambas, devolve ambiguidade em vez de somar silenciosamente.
  export function resolverEntidade(termo, opcoes = []) {
    const busca = normalizarBusca(termo);
    if (!busca) return { status: 'vazio', correspondencias: [] };
    const validas = [...new Set(opcoes.map(texto).filter(Boolean))];
    const exatas = validas.filter(v => normalizarBusca(v) === busca);
    if (exatas.length === 1) return { status: 'exato', valor: exatas[0], correspondencias: exatas };
    if (exatas.length > 1) return { status: 'ambiguo', correspondencias: exatas };
    const parciais = validas.filter(v => normalizarBusca(v).includes(busca));
    if (parciais.length === 1) return { status: 'parcial_unico', valor: parciais[0], correspondencias: parciais };
    if (parciais.length > 1) return { status: 'ambiguo', correspondencias: parciais };
    return { status: 'nao_encontrado', correspondencias: [] };
  }
  
  export function resolverListaEntidades(termos = [], opcoes = []) {
    const resolucoes = termos.map(termo => ({ termo, ...resolverEntidade(termo, opcoes) }));
    const ambiguos = resolucoes.filter(r => r.status === 'ambiguo');
    const ausentes = resolucoes.filter(r => r.status === 'nao_encontrado' || r.status === 'vazio');
    return {
      ok: !ambiguos.length && !ausentes.length,
      valores: [...new Set(resolucoes.filter(r => r.valor).map(r => r.valor))],
      ambiguos, ausentes,
    };
  }
  