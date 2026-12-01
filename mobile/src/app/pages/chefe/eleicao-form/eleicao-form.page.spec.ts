import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { ModalController, NavController, ToastController } from '@ionic/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionService } from '../../../core/auth/session.service';

import { EleicaoFormPage } from './eleicao-form.page';

describe('EleicaoFormPage', () => {
	let httpMock: HttpTestingController;
	let session: SessionService;
	let page: EleicaoFormPage;
	const toastCreate = vi.fn().mockResolvedValue({ present: vi.fn().mockResolvedValue(undefined) });
	let navigateByUrlSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		toastCreate.mockClear();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				provideHttpClient(),
				provideHttpClientTesting(),
				{
					provide: ActivatedRoute,
					useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } },
				},
				{ provide: ToastController, useValue: { create: toastCreate } },
				{ provide: ModalController, useValue: { create: vi.fn() } },
				{ provide: NavController, useValue: { navigateRoot: vi.fn().mockResolvedValue(true) } },
			],
		});

		httpMock = TestBed.inject(HttpTestingController);
		session = TestBed.inject(SessionService);
		navigateByUrlSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
		session.iniciarSessao(
			{
				access_token: 'jwt-chefe',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 3_600_000).toISOString(),
				usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
			},
			'http://127.0.0.1:8000',
		);

		const fixture = TestBed.createComponent(EleicaoFormPage);
		page = fixture.componentInstance;
	});

	afterEach(() => {
		page.ngOnDestroy();
		session.encerrarSessao(undefined, false);
		httpMock.verify();
	});

	it('cancela consulta e salvamento pendentes ao encerrar a sessão sem exibir toast ou navegar', () => {
		page.ionViewWillEnter();
		const reqCarga = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes/1');

		session.encerrarSessao('Logout', false);
		expect(reqCarga.cancelled).toBe(true);
		expect(page.original()).toBeNull();

		// Reautentica para iniciar criação e encerra sessão antes da resposta do POST.
		session.iniciarSessao(
			{
				access_token: 'jwt-chefe-2',
				token_type: 'bearer',
				expira_em: new Date(Date.now() + 3_600_000).toISOString(),
				usuario: { id: 1, nome: 'Chefe', perfil: 'CHEFE_SECAO' },
			},
			'http://127.0.0.1:8000',
		);
		page.eleicaoId.set(null);
		page.form.setValue({
			descricao: 'Eleição Teste',
			data: '2026-12-08',
			turno: 1,
			horario_abertura: '08:00',
			horario_encerramento: '17:00',
		});

		page.salvar();
		const reqCriar = httpMock.expectOne('http://127.0.0.1:8000/api/v1/eleicoes');
		session.encerrarSessao('Logout', false);

		expect(reqCriar.cancelled).toBe(true);
		expect(toastCreate).not.toHaveBeenCalled();
		expect(navigateByUrlSpy).not.toHaveBeenCalled();
	});
});
