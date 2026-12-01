import type { components } from './api.generated';

export type Perfil = components['schemas']['Perfil'];
export type Cargo = components['schemas']['Cargo'];
export type StatusEleicao = components['schemas']['StatusEleicao'];
export type TipoVoto = components['schemas']['TipoVoto'];
export type ModoEscolha = components['schemas']['ModoEscolha'];
export type SituacaoCargo = components['schemas']['SituacaoCargo'];

export type UsuarioResposta = components['schemas']['UsuarioResposta'];
export type UsuarioLogadoResposta = components['schemas']['UsuarioLogadoResposta'];
export type LoginResposta = components['schemas']['LoginResposta'];

export type LinkResposta = components['schemas']['LinkResposta'];
export type EleicaoResposta = components['schemas']['EleicaoResposta'];
export type NovaEleicao = components['schemas']['NovaEleicao'];
export type AlteracaoEleicao = components['schemas']['AlteracaoEleicao'];

export type CandidaturaResposta = components['schemas']['CandidaturaResposta'];
export type NovaCandidatura = components['schemas']['NovaCandidatura'];
export type AlteracaoCandidatura = components['schemas']['AlteracaoCandidatura'];

export type EleitorResposta = components['schemas']['EleitorResposta'];
export type NovoEleitor = components['schemas']['NovoEleitor'];
export type AlteracaoEleitor = components['schemas']['AlteracaoEleitor'];
export type PaginaEleitores = components['schemas']['PaginaResposta_EleitorResposta_'];

export type CandidatoResposta = components['schemas']['CandidatoResposta'];
export type NovoCandidato = components['schemas']['NovoCandidato'];
export type AlteracaoCandidato = components['schemas']['AlteracaoCandidato'];
export type PaginaCandidatos = components['schemas']['PaginaResposta_CandidatoResposta_'];

export type PartidoResposta = components['schemas']['PartidoResposta'];
export type NovoPartido = components['schemas']['NovoPartido'];

export type CandidatoNaCedula = components['schemas']['CandidatoNaCedula'];
export type CargoNaCedula = components['schemas']['CargoNaCedula'];
export type CedulaResposta = components['schemas']['CedulaResposta'];
export type PedidoRegistroVoto = components['schemas']['PedidoRegistroVoto'];
export type PreviaVotoResposta = components['schemas']['PreviaVotoResposta'];
export type PedidoConfirmacaoVoto = components['schemas']['PedidoConfirmacaoVoto'];
export type ComprovanteVotoResposta = components['schemas']['ComprovanteVotoResposta'];
export type ParticipacaoResposta = components['schemas']['ParticipacaoResposta'];

export type LinhaApuracaoResposta = components['schemas']['LinhaApuracaoResposta'];
export type ResultadoCargoResposta = components['schemas']['ResultadoCargoResposta'];
export type ComparecimentoResposta = components['schemas']['ComparecimentoResposta'];
export type ApuracaoResposta = components['schemas']['ApuracaoResposta'];

export type CorpoDoErro = components['schemas']['CorpoDoErro'];
export type ErroResposta = components['schemas']['ErroResposta'];

export interface HealthResposta {
	status: string;
}

export interface IntegranteGrupo {
	nome: string;
	curso: string;
	instituicao: string;
}

export const INTEGRANTES_GRUPO: readonly IntegranteGrupo[] = [
	{
		nome: 'Pedro Farias',
		curso: 'Bacharelado em Sistemas de Informação',
		instituicao: 'UNIRIO',
	},
	{
		nome: 'Marcos Lacaille',
		curso: 'Bacharelado em Sistemas de Informação',
		instituicao: 'UNIRIO',
	},
];

export const ORDEM_CARGOS: readonly Cargo[] = [
	'DEPUTADO_FEDERAL',
	'DEPUTADO_ESTADUAL',
	'SENADOR',
	'GOVERNADOR',
	'PRESIDENTE',
];

export const CARGOS_SEGUNDO_TURNO: readonly Cargo[] = ['GOVERNADOR', 'PRESIDENTE'];

export const DIGITOS_POR_CARGO: Record<Cargo, number> = {
	DEPUTADO_FEDERAL: 4,
	DEPUTADO_ESTADUAL: 5,
	SENADOR: 3,
	GOVERNADOR: 2,
	PRESIDENTE: 2,
};

export const ROTULO_CARGO: Record<Cargo, string> = {
	DEPUTADO_FEDERAL: 'Deputado Federal',
	DEPUTADO_ESTADUAL: 'Deputado Estadual',
	SENADOR: 'Senador',
	GOVERNADOR: 'Governador',
	PRESIDENTE: 'Presidente',
};

export const ROTULO_PERFIL: Record<Perfil, string> = {
	CHEFE_SECAO: 'Chefe da Seção',
	ELEITOR: 'Eleitor',
	CANDIDATO: 'Candidato',
};

export const ROTULO_STATUS_ELEICAO: Record<StatusEleicao, string> = {
	AGENDADA: 'Agendada',
	ABERTA: 'Aberta',
	ENCERRADA: 'Encerrada',
};

export const ROTULO_SITUACAO_CARGO: Record<SituacaoCargo, string> = {
	DEFINIDO: 'Mais votado definido',
	EMPATE: 'Empate técnico',
	SEM_VOTOS_VALIDOS: 'Sem votos válidos',
};

export function temLinkEleicao(eleicao: EleicaoResposta, rel: string): boolean {
	return eleicao.links.some((link) => link.rel === rel);
}
