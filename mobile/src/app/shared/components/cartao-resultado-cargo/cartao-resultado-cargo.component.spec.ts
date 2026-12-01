import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { ResultadoCargoResposta } from '../../../core/types/dominio.types';

import { CartaoResultadoCargoComponent } from './cartao-resultado-cargo.component';

describe('CartaoResultadoCargoComponent', () => {
	const resultadoBase: ResultadoCargoResposta = {
		cargo: 'PRESIDENTE',
		situacao: 'DEFINIDO',
		criterio: 'DESEMPATE_POR_IDADE',
		total_votos: 2,
		votos_validos: 2,
		brancos: 0,
		nulos: 0,
		mais_votado: {
			numero: '10',
			nome_urna: 'Carlos Lima',
			partido_sigla: 'PINO',
			votos: 1,
			percentual_validos: '50.00',
		},
		candidatos: [
			{
				numero: '10',
				nome_urna: 'Carlos Lima',
				partido_sigla: 'PINO',
				votos: 1,
				percentual_validos: '50.00',
			},
			{
				numero: '20',
				nome_urna: 'Marina Costa',
				partido_sigla: 'UC',
				votos: 1,
				percentual_validos: '50.00',
			},
		],
	};

	it('formata percentuais com vírgula em pt-BR e destaca critério de desempate por idade', () => {
		const fixture = TestBed.createComponent(CartaoResultadoCargoComponent);
		fixture.componentRef.setInput('resultado', resultadoBase);
		fixture.componentRef.setInput('tipo', 'FINAL');
		fixture.detectChanges();

		const comp = fixture.componentInstance;
		expect(comp.rotuloSituacao()).toBe('Desempate por idade');
		expect(comp.formatarPercentual('50.00')).toBe('50,00%');
		expect(comp.formatarPercentual('100.00')).toBe('100,00%');
		expect(fixture.nativeElement.textContent).toContain('50,00%');
		expect(fixture.nativeElement.textContent).toContain('Critério: maior idade');
	});
});
