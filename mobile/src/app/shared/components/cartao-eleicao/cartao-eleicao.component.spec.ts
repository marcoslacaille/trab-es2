import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import type { EleicaoResposta } from '../../../core/types/dominio.types';

import { CartaoEleicaoComponent } from './cartao-eleicao.component';

describe('CartaoEleicaoComponent', () => {
	const eleicaoBase = (status: EleicaoResposta['status'], rels: string[]): EleicaoResposta => ({
		id: 1,
		descricao: 'Eleições Gerais 2026 — 1º turno',
		data: '2026-12-08',
		turno: 1,
		horario_abertura: '08:00:00',
		horario_encerramento: '17:00:00',
		status,
		aberta_em: null,
		encerrada_em: null,
		links: rels.map((rel) => ({ rel, metodo: 'GET', href: `/api/v1/eleicoes/1/${rel}` })),
	});

	it('habilita ações do Chefe com base nos links HATEOAS recebidos', () => {
		TestBed.configureTestingModule({
			providers: [provideRouter([])],
		});
		const fixture = TestBed.createComponent(CartaoEleicaoComponent);
		fixture.componentRef.setInput(
			'eleicao',
			eleicaoBase('AGENDADA', ['editar', 'candidaturas', 'abrir']),
		);
		fixture.componentRef.setInput('perfil', 'CHEFE_SECAO');
		fixture.detectChanges();

		const comp = fixture.componentInstance;
		expect(comp.podeEditar()).toBe(true);
		expect(comp.podeAbrir()).toBe(true);
		expect(comp.podeEncerrar()).toBe(false);
		expect(comp.mostrarVotarEleitor()).toBe(false);
	});

	it('mantém ação Votar acessível para o Eleitor mesmo em eleição encerrada', () => {
		TestBed.configureTestingModule({
			providers: [provideRouter([])],
		});
		const fixture = TestBed.createComponent(CartaoEleicaoComponent);
		fixture.componentRef.setInput('eleicao', eleicaoBase('ENCERRADA', ['resultado']));
		fixture.componentRef.setInput('perfil', 'ELEITOR');
		fixture.detectChanges();

		const comp = fixture.componentInstance;
		expect(comp.mostrarVotarEleitor()).toBe(true);
		expect(comp.podeResultado()).toBe(true);
		expect(comp.podeParcial()).toBe(false);
	});
});
