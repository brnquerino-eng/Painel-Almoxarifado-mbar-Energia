// Contexto estruturado para continuidade, sem armazenar dados financeiros.
const periodoValido = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes>=1 && p.mes<=12;
const chave = p => `${p.ano}-${p.mes}`;
const unico = ps => [...new Map(ps.filter(periodoValido).map(p=>[chave(p),p])).values()];
export function atualizarContexto(contexto = {}, resultado = {}, plano = null) {
  if (!resultado?.ok) return contexto;
  const novo = resultado.contexto || {};
  const periodos = unico(novo.periodos || plano?.periodos || contexto.periodos || []);
  const anterior = contexto.periodos?.length === 1 ? contexto.periodos[0] : contexto.periodoReferencia;
  return {
    ...contexto, ...novo,
    periodos,
    periodoReferencia: periodos.length === 1 ? periodos[0] : anterior,
    indicador: plano?.indicador || novo.indicador || contexto.indicador || 'valor_estoque',
    operacao: plano?.operacao || novo.operacao || (resultado.auditoria?.operacao === 'compararFechamentos' ? 'comparar' : resultado.auditoria?.operacao) || contexto.operacao || 'total',
    empresas: novo.empresas ?? plano?.empresas ?? contexto.empresas ?? [],
    regioes: novo.regioes ?? plano?.regioes ?? contexto.regioes ?? [],
    escopo: novo.escopo ?? (plano?.escopo === 'todos' ? null : plano?.escopo) ?? contexto.escopo ?? null,
    tipos: novo.tipos ?? contexto.tipos ?? [],
  };
}
export function contextoParaIA(contexto = {}, periodosDisponiveis = []) {
  const ultimoPeriodo = periodosDisponiveis.at(-1) || null;
  return {
    periodos: contexto.periodos || [],
    periodoReferencia: contexto.periodoReferencia || null,
    ultimoPeriodo,
    indicador: contexto.indicador || 'valor_estoque',
    operacao: contexto.operacao || 'total',
    empresas: contexto.empresas || [], regioes: contexto.regioes || [],
    escopo: contexto.escopo || null, tipos: contexto.tipos || [],
  };
}
