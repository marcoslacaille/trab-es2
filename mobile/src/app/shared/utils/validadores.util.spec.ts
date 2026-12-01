import { describe, expect, it } from 'vitest';

import {
	apenasDigitos,
	cpfValido,
	formatarCpf,
	formatarDataBr,
	formatarHoraCurta,
	formatarNumeroBr,
	numeroValidoParaCargo,
	tituloEleitorValido,
} from './validadores.util';

describe('validadores.util', () => {
	it('extrai apenas dígitos de strings mascaradas', () => {
		expect(apenasDigitos('291.417.776-38')).toBe('29141777638');
		expect(apenasDigitos('abc123def')).toBe('123');
	});

	it('valida CPF válido com e sem máscara e rejeita inválidos', () => {
		expect(cpfValido('291.417.776-38')).toBe(true);
		expect(cpfValido('01152449303')).toBe(true);
		expect(cpfValido('111.111.111-11')).toBe(false);
		expect(cpfValido('291.417.776-39')).toBe(false);
		expect(cpfValido('12345')).toBe(false);
	});

	it('formata CPF progressivamente', () => {
		expect(formatarCpf('291')).toBe('291');
		expect(formatarCpf('291417')).toBe('291.417');
		expect(formatarCpf('291417776')).toBe('291.417.776');
		expect(formatarCpf('29141777638')).toBe('291.417.776-38');
	});

	it('valida título de eleitor com exatamente 12 dígitos', () => {
		expect(tituloEleitorValido('100000000001')).toBe(true);
		expect(tituloEleitorValido('1000-0000-0001')).toBe(true);
		expect(tituloEleitorValido('123456')).toBe(false);
	});

	it('valida número conforme a quantidade de dígitos exigida por cargo', () => {
		expect(numeroValidoParaCargo('10', 'PRESIDENTE')).toBe(true);
		expect(numeroValidoParaCargo('100', 'PRESIDENTE')).toBe(false);
		expect(numeroValidoParaCargo('100', 'SENADOR')).toBe(true);
		expect(numeroValidoParaCargo('1001', 'DEPUTADO_FEDERAL')).toBe(true);
		expect(numeroValidoParaCargo('10001', 'DEPUTADO_ESTADUAL')).toBe(true);
		expect(numeroValidoParaCargo('01', 'GOVERNADOR')).toBe(false);
	});

	it('formata datas ISO, horários curtos e números pt-BR', () => {
		expect(formatarDataBr('2026-12-08')).toBe('08/12/2026');
		expect(formatarHoraCurta('08:00:00')).toBe('08:00');
		expect(formatarNumeroBr(1250)).toBe('1.250');
	});
});
