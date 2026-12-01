import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { TecladoUrnaComponent } from './teclado-urna.component';

describe('TecladoUrnaComponent', () => {
	const criarComponente = () => {
		const fixture = TestBed.createComponent(TecladoUrnaComponent);
		fixture.componentRef.setInput('cargo', 'PRESIDENTE');
		fixture.componentRef.setInput('digitosEsperados', 2);
		fixture.componentRef.setInput('candidatos', [
			{ numero: '10', nome_urna: 'Carlos Lima', partido_sigla: 'PINO' },
			{ numero: '20', nome_urna: 'Marina Costa', partido_sigla: 'UC' },
		]);
		fixture.detectChanges();
		return fixture;
	};

	it('identifica candidato correspondente ao completar os dígitos do cargo', () => {
		const fixture = criarComponente();
		const comp = fixture.componentInstance;

		comp.digitar('1');
		expect(comp.numeroCompleto()).toBe(false);
		expect(comp.candidatoEncontrado()).toBeNull();

		comp.digitar('0');
		expect(comp.numeroCompleto()).toBe(true);
		expect(comp.candidatoEncontrado()?.nome_urna).toBe('Carlos Lima');
		expect(comp.avisoNulo()).toBe(false);
	});

	it('exibe aviso de voto nulo quando o número digitado não existe na cédula', () => {
		const fixture = criarComponente();
		const comp = fixture.componentInstance;

		comp.digitar('9');
		comp.digitar('9');

		expect(comp.numeroCompleto()).toBe(true);
		expect(comp.candidatoEncontrado()).toBeNull();
		expect(comp.avisoNulo()).toBe(true);
	});

	it('emite eventos de registrar número e branco corretamente', () => {
		const fixture = criarComponente();
		const comp = fixture.componentInstance;
		const spyNumero = vi.fn();
		const spyBranco = vi.fn();
		comp.registrarNumero.subscribe(spyNumero);
		comp.registrarBranco.subscribe(spyBranco);

		comp.selecionarCandidato('20');
		comp.enviarNumero();
		expect(spyNumero).toHaveBeenCalledWith('20');

		comp.enviarBranco();
		expect(spyBranco).toHaveBeenCalledTimes(1);
		expect(comp.numeroDigitado()).toBe('');
	});
});
