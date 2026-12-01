import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import type { ErroResposta } from '../types/dominio.types';

export interface ErroApi {
	status: number;
	codigo: string;
	mensagem: string;
	detalhes: Record<string, unknown>;
	campos: Record<string, string>;
	ehErroRede: boolean;
}

interface CampoErroDetalhe {
	campo: string;
	mensagem: string;
}

const MENSAGENS_POR_CODIGO: Record<string, string> = {
	CREDENCIAIS_INVALIDAS: 'CPF ou senha inválidos. Confira os dados e tente novamente.',
	TOKEN_INVALIDO: 'Sessão inválida ou expirada. Faça login novamente.',
	NAO_AUTENTICADO: 'É necessário fazer login para acessar este recurso.',
	PERFIL_NAO_AUTORIZADO: 'Seu perfil não tem permissão para esta operação.',
	ELEICAO_NAO_ABERTA: 'A votação não está disponível porque esta eleição não está aberta.',
	JANELA_ENCERRADA: 'O horário de votação desta eleição já se encerrou.',
	ELEITOR_NAO_APTO: 'Eleitor cadastrado após a abertura da eleição não está apto a votar neste pleito.',
	VOTO_JA_REGISTRADO: 'Você já registrou e confirmou seu voto para este cargo nesta eleição.',
	CEDULA_EXPIRADA: 'A prévia do voto expirou (limite de 5 minutos). Registre novamente.',
	CEDULA_INVALIDA: 'Cédula inválida para este eleitor ou eleição. Tente registrar novamente.',
	APURACAO_INDISPONIVEL: 'A apuração solicitada não está disponível para o status atual da eleição.',
	SEM_CANDIDATURA_NA_ELEICAO: 'Você não possui candidatura registrada nesta eleição.',
	CARGO_NAO_PERMITIDO: 'Candidatos podem acompanhar na parcial apenas o cargo que disputam.',
	EXCLUSAO_BLOQUEADA: 'Não é possível excluir este registro porque há vínculos dependentes.',
	OUTRA_ELEICAO_ABERTA: 'Já existe outra eleição aberta. Encerre-a antes de abrir esta.',
	FORA_DA_DATA: 'A eleição só pode ser aberta na data agendada.',
	FORA_DA_JANELA: 'A eleição só pode ser aberta dentro da janela de horários configurada.',
	SEM_CANDIDATURAS: 'Cadastre ao menos uma candidatura antes de abrir a eleição.',
	SEGUNDO_TURNO_INCOMPLETO: 'No 2º turno, cada cargo disputado exige exatamente 2 candidaturas.',
	CPF_INVALIDO: 'CPF inválido. Verifique os dígitos informados.',
	CPF_JA_CADASTRADO: 'Já existe um usuário cadastrado com este CPF.',
	TITULO_JA_CADASTRADO: 'Já existe um eleitor cadastrado com este título de eleitor.',
	IDADE_MINIMA: 'O eleitor precisa ter pelo menos 16 anos completos.',
	PARTIDO_DUPLICADO: 'Já existe um partido com esta sigla, nome ou número.',
	ELEICAO_DUPLICADA: 'Já existe uma eleição cadastrada para esta data e turno.',
	NUMERO_JA_UTILIZADO: 'Este número já está em uso por outra candidatura neste cargo.',
	CANDIDATURA_DUPLICADA: 'Este candidato já possui candidatura nesta eleição.',
	ELEICAO_NAO_ENCONTRADA: 'Eleição não encontrada.',
	ELEITOR_NAO_ENCONTRADO: 'Eleitor não encontrado.',
	CANDIDATO_NAO_ENCONTRADO: 'Candidato não encontrado.',
	CANDIDATURA_NAO_ENCONTRADA: 'Candidatura não encontrada.',
	ERRO_INTERNO: 'Ocorreu um erro interno no servidor. Tente novamente em instantes.',
};

@Injectable({ providedIn: 'root' })
export class ErrorMapperService {
	mapear(erro: unknown): ErroApi {
		if (this.jaEhErroApi(erro)) {
			return erro;
		}
		if (erro instanceof HttpErrorResponse) {
			return this.mapearHttp(erro);
		}
		if (erro instanceof Error && erro.name === 'TimeoutError') {
			return {
				status: 0,
				codigo: 'TEMPO_ESGOTADO',
				mensagem:
					'A API demorou demais para responder. Verifique a conexão e o endereço do servidor.',
				detalhes: {},
				campos: {},
				ehErroRede: true,
			};
		}
		return {
			status: 0,
			codigo: 'ERRO_DESCONHECIDO',
			mensagem: erro instanceof Error ? erro.message : 'Ocorreu uma falha inesperada.',
			detalhes: {},
			campos: {},
			ehErroRede: false,
		};
	}

	private mapearHttp(resposta: HttpErrorResponse): ErroApi {
		if (resposta.status === 0) {
			return {
				status: 0,
				codigo: 'FALHA_COMUNICACAO',
				mensagem:
					'Falha na comunicação com a API. Confira se o servidor está no ar e se o endereço configurado está correto.',
				detalhes: {},
				campos: {},
				ehErroRede: true,
			};
		}

		const corpo = resposta.error as Partial<ErroResposta> | null | undefined;
		const erroApi = corpo?.erro;
		const codigo = erroApi?.codigo ?? `HTTP_${resposta.status}`;
		const detalhes = (erroApi?.detalhes ?? {}) as Record<string, unknown>;
		const campos = this.extrairCampos(detalhes);
		const mensagemPadrao = erroApi?.mensagem || MENSAGENS_POR_CODIGO[codigo];
		const mensagem =
			mensagemPadrao ||
			(resposta.status === 404
				? 'Registro não encontrado.'
				: resposta.status >= 500
					? MENSAGENS_POR_CODIGO['ERRO_INTERNO']
					: 'Não foi possível concluir a solicitação.');

		return {
			status: resposta.status,
			codigo,
			mensagem,
			detalhes,
			campos,
			ehErroRede: resposta.status >= 500,
		};
	}

	private extrairCampos(detalhes: Record<string, unknown>): Record<string, string> {
		const lista = detalhes['campos'];
		if (!Array.isArray(lista)) {
			return {};
		}
		const mapa: Record<string, string> = {};
		for (const item of lista as CampoErroDetalhe[]) {
			if (item && typeof item.campo === 'string' && typeof item.mensagem === 'string') {
				mapa[item.campo] = item.mensagem;
			}
		}
		return mapa;
	}

	private jaEhErroApi(valor: unknown): valor is ErroApi {
		return (
			typeof valor === 'object' &&
			valor !== null &&
			'codigo' in valor &&
			'mensagem' in valor &&
			'ehErroRede' in valor
		);
	}
}
