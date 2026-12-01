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
		expect(comp.numeroValido()).toBe(true);
		expect(comp.candidatoEncontrado()?.nome_urna).toBe('Carlos Lima');
		expect(comp.avisoNulo()).toBe(false);
	});

	it('exibe aviso de voto nulo quando um número válido não existe na cédula', () => {
		const fixture = criarComponente();
		const comp = fixture.componentInstance;

		comp.digitar('9');
		comp.digitar('9');

		expect(comp.numeroCompleto()).toBe(true);
		expect(comp.numeroValido()).toBe(true);
		expect(comp.candidatoEncontrado()).toBeNull();
		expect(comp.avisoNulo()).toBe(true);
	});

	it('recusa zero à esquerda como inválido em vez de anunciar voto nulo', () => {
		const fixture = criarComponente();
		const comp = fixture.componentInstance;
		const spyNumero = vi.fn();
		comp.registrarNumero.subscribe(spyNumero);

		comp.digitar('0');
		comp.digitar('5');

		expect(comp.numeroComZeroInicial()).toBe(true);
		expect(comp.numeroValido()).toBe(false);
		expect(comp.avisoNulo()).toBe(false);

		comp.enviarNumero();
		expect(spyNumero).not.toHaveBeenCalled();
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
