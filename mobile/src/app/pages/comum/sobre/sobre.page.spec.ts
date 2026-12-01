import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { describe, expect, it } from 'vitest';

import { SobrePage } from './sobre.page';

describe('SobrePage', () => {
	it('exibe os integrantes Pedro Farias e Marcos Lacaille', () => {
		TestBed.configureTestingModule({
			providers: [
				provideIonicAngular(),
				provideHttpClient(),
				provideHttpClientTesting(),
				provideRouter([]),
			],
		});

		const fixture = TestBed.createComponent(SobrePage);
		fixture.detectChanges();

		const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(texto).toContain('Pedro Farias');
		expect(texto).toContain('Marcos Lacaille');
	});
});
