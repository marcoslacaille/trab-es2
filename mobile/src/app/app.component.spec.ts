import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppComponent } from './app.component';

describe('AppComponent', () => {
	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideRouter([])],
		});
	});

	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('move foco do skip link para o ion-content da página ativa sem recarregar a página', () => {
		const fixture = TestBed.createComponent(AppComponent);
		const comp = fixture.componentInstance;

		document.body.innerHTML = `
			<ion-router-outlet id="conteudo-principal" tabindex="-1">
				<div class="ion-page ion-page-hidden"><ion-content id="oculto"></ion-content></div>
				<div class="ion-page"><ion-content id="ativo"></ion-content></div>
			</ion-router-outlet>
		`;

		const outlet = document.getElementById('conteudo-principal')!;
		const ativo = document.getElementById('ativo')!;
		const focusOutlet = vi.spyOn(outlet, 'focus');
		const focusAtivo = vi.spyOn(ativo, 'focus');

		const evento = new MouseEvent('click', { cancelable: true });
		comp.irParaConteudoPrincipal(evento);

		expect(evento.defaultPrevented).toBe(true);
		expect(focusAtivo).toHaveBeenCalledTimes(1);
		expect(focusOutlet).not.toHaveBeenCalled();
		expect(ativo.getAttribute('tabindex')).toBe('-1');
	});

	it('usa o outlet #conteudo-principal como fallback quando não há ion-content ativo', () => {
		const fixture = TestBed.createComponent(AppComponent);
		const comp = fixture.componentInstance;

		document.body.innerHTML =
			'<ion-router-outlet id="conteudo-principal" tabindex="-1"></ion-router-outlet>';
		const outlet = document.getElementById('conteudo-principal')!;
		const focusOutlet = vi.spyOn(outlet, 'focus');

		const evento = new MouseEvent('click', { cancelable: true });
		comp.irParaConteudoPrincipal(evento);

		expect(evento.defaultPrevented).toBe(true);
		expect(focusOutlet).toHaveBeenCalledTimes(1);
	});
});
