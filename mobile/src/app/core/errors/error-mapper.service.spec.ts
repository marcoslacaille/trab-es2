import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import { ErrorMapperService } from './error-mapper.service';

describe('ErrorMapperService', () => {
	const mapper = new ErrorMapperService();

	it('mapeia erro de autenticação (401 CREDENCIAIS_INVALIDAS)', () => {
		const resposta = new HttpErrorResponse({
			status: 401,
			error: {
				erro: {
					codigo: 'CREDENCIAIS_INVALIDAS',
					mensagem: 'CPF ou senha inválidos.',
					detalhes: {},
				},
			},
		});

		const erro = mapper.mapear(resposta);
		expect(erro.status).toBe(401);
		expect(erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
		expect(erro.mensagem).toBe('CPF ou senha inválidos.');
		expect(erro.ehErroRede).toBe(false);
	});

	it('mapeia falha de comunicação com a API (status 0 e TimeoutError)', () => {
		const erroRede = mapper.mapear(new HttpErrorResponse({ status: 0 }));
		expect(erroRede.codigo).toBe('FALHA_COMUNICACAO');
		expect(erroRede.ehErroRede).toBe(true);

		const timeoutErr = new Error('Timeout');
		timeoutErr.name = 'TimeoutError';
		const erroTimeout = mapper.mapear(timeoutErr);
		expect(erroTimeout.codigo).toBe('TEMPO_ESGOTADO');
		expect(erroTimeout.ehErroRede).toBe(true);
	});

	it('mapeia tentativa de voto em eleição fechada (409 ELEICAO_NAO_ABERTA)', () => {
		const resposta = new HttpErrorResponse({
			status: 409,
			error: {
				erro: {
					codigo: 'ELEICAO_NAO_ABERTA',
					mensagem: 'A eleição não está aberta.',
					detalhes: { status: 'ENCERRADA' },
				},
			},
		});

		const erro = mapper.mapear(resposta);
		expect(erro.status).toBe(409);
		expect(erro.codigo).toBe('ELEICAO_NAO_ABERTA');
		expect(erro.detalhes['status']).toBe('ENCERRADA');
	});

	it('mapeia tentativa de votar novamente (409 VOTO_JA_REGISTRADO)', () => {
		const resposta = new HttpErrorResponse({
			status: 409,
			error: {
				erro: {
					codigo: 'VOTO_JA_REGISTRADO',
					mensagem: 'Você já votou neste cargo nesta eleição.',
					detalhes: {},
				},
			},
		});

		const erro = mapper.mapear(resposta);
		expect(erro.status).toBe(409);
		expect(erro.codigo).toBe('VOTO_JA_REGISTRADO');
	});

	it('mapeia registro não encontrado (404 ELEITOR_NAO_ENCONTRADO)', () => {
		const resposta = new HttpErrorResponse({
			status: 404,
			error: {
				erro: {
					codigo: 'ELEITOR_NAO_ENCONTRADO',
					mensagem: 'Eleitor não encontrado.',
					detalhes: {},
				},
			},
		});

		const erro = mapper.mapear(resposta);
		expect(erro.status).toBe(404);
		expect(erro.codigo).toBe('ELEITOR_NAO_ENCONTRADO');
	});

	it('extrai erros por campo de respostas 422', () => {
		const resposta = new HttpErrorResponse({
			status: 422,
			error: {
				erro: {
					codigo: 'DADOS_INVALIDOS',
					mensagem: 'Os dados enviados são inválidos.',
					detalhes: {
						campos: [
							{ campo: 'cpf', mensagem: 'CPF inválido.' },
							{ campo: 'senha', mensagem: 'Mínimo de 8 caracteres.' },
						],
					},
				},
			},
		});

		const erro = mapper.mapear(resposta);
		expect(erro.campos['cpf']).toBe('CPF inválido.');
		expect(erro.campos['senha']).toBe('Mínimo de 8 caracteres.');
	});
});
