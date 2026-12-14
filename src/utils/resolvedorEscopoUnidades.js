// src/utils/resolvedorEscopoUnidades.js
// Descobre unidades em cada consulta, a partir da base autorizada e do fechamento.
import { normalizarBusca } from './catalogoInteligente';
const norm = normalizarBusca;
const raiz = nome => norm(nome).replace(/\s+GERENCIAL$/, '').trim();
const gerencial = nome => /\sGERENCIAL$/.test(norm(nome));

export function resolverEscopoUnidades(empresas = [], escopo = 'todos', catalogo = [], periodo = null) {
  if (!Array.isArray(empresas) || !Array.isArray(catalogo)) return {ok:false,erro:'Dados de unidades inválidos.'};
  if (!['todos','ativas','gerenciais',null].includes(escopo)) return {ok:false,erro:'Escopo inválido.'};
  // catalogo pode conter strings ou registros com nome e periodo.
  const registros = catalogo.map(x => typeof x === 'string'
    ? {nome:x,ano:null,mes:null}
    : {nome:x.unidade_almoxarifado ?? x.nome,ano:Number(x.ano_referencia ?? x.ano),mes:Number(x.mes_referencia ?? x.mes)})
    .filter(x => x.nome);
  const disponiveis = periodo ? registros.filter(x => x.ano === Number(periodo.ano) && x.mes === Number(periodo.mes)) : registros;
  const nomes = [...new Map(disponiveis.map(x => [norm(x.nome),x.nome])).values()];
  const universo = [...new Map(registros.map(x => [norm(x.nome),x.nome])).values()];
  const unidades = [], ausentes = [], ambiguas = [];
  for (const solicitada of empresas) {
    const origem = universo.filter(x => norm(x) === norm(solicitada));
    if (origem.length !== 1) { ausentes.push({empresa:solicitada,motivo:'não encontrada no catálogo autorizado'});continue; }
    const origemNome = origem[0];
    // Uma unidade operacional só pode corresponder a gerencial com a MESMA raiz normalizada.
    // Nomes abreviados, como Norte Flu. / Norte Fluminense, exigem cadastro de alias validado.
    const candidatos = nomes.filter(x => raiz(x) === raiz(origemNome) &&
      (escopo === 'gerenciais' ? gerencial(x) : escopo === 'ativas' ? !gerencial(x) : norm(x) === norm(origemNome)));
    if (candidatos.length === 1) unidades.push(candidatos[0]);
    else if (candidatos.length > 1) ambiguas.push({empresa:solicitada,candidatos});
    else ausentes.push({empresa:solicitada,motivo:periodo?'sem unidade correspondente neste fechamento':'sem unidade correspondente'});
  }
  return {
    ok:!ausentes.length&&!ambiguas.length,
    unidades:[...new Set(unidades)], ausentes, ambiguas,
    erro:ausentes.length ? `Unidades não encontradas no período solicitado: ${ausentes.map(x=>`${x.empresa} (${x.motivo})`).join('; ')}.` :
      ambiguas.length ? 'Existem correspondências ambíguas. Informe a unidade exata.' : null,
  };
}
