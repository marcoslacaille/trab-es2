import { Component, computed, input, output, signal } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { backspaceOutline, checkmarkDoneOutline } from 'ionicons/icons';

import type { CandidatoNaCedula, Cargo } from '../../../core/types/dominio.types';
import { ROTULO_CARGO } from '../../../core/types/dominio.types';
import { numeroValidoParaCargo } from '../../utils/validadores.util';

@Component({
	selector: 'app-teclado-urna',
	templateUrl: './teclado-urna.component.html',
	styleUrls: ['./teclado-urna.component.scss'],
	imports: [IonButton, IonIcon],
})
export class TecladoUrnaComponent {
	readonly cargo = input.required<Cargo>();
	readonly digitosEsperados = input.required<number>();
	readonly candidatos = input.required<CandidatoNaCedula[]>();
	readonly ocupado = input<boolean>(false);

	readonly registrarNumero = output<string>();
	readonly registrarBranco = output<void>();

	readonly numeroDigitado = signal('');
	readonly teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

	readonly nomeCargo = computed(() => ROTULO_CARGO[this.cargo()]);
	readonly slotsVisor = computed(() => {
		const total = this.digitosEsperados();
		const valor = this.numeroDigitado();
		return Array.from({ length: total }, (_, idx) => valor[idx] ?? '');
	});
	readonly numeroCompleto = computed(() => this.numeroDigitado().length === this.digitosEsperados());
	readonly numeroComZeroInicial = computed(() => this.numeroDigitado().startsWith('0'));
	readonly numeroValido = computed(
		() => this.numeroCompleto() && numeroValidoParaCargo(this.numeroDigitado(), this.cargo()),
	);
	readonly candidatoEncontrado = computed<CandidatoNaCedula | null>(() => {
		if (!this.numeroValido()) {
			return null;
		}
		return this.candidatos().find((c) => c.numero === this.numeroDigitado()) ?? null;
	});
	readonly avisoNulo = computed(() => this.numeroValido() && this.candidatoEncontrado() === null);

	constructor() {
		addIcons({ backspaceOutline, checkmarkDoneOutline });
	}

	digitar(digito: string): void {
		if (this.ocupado()) {
			return;
		}
		if (this.numeroDigitado().length < this.digitosEsperados()) {
			this.numeroDigitado.update((atual) => atual + digito);
		}
	}

	apagarUltimo(): void {
		if (this.ocupado()) {
			return;
		}
		this.numeroDigitado.update((atual) => atual.slice(0, -1));
	}

	corrigir(): void {
		if (this.ocupado()) {
			return;
		}
		this.numeroDigitado.set('');
	}

	selecionarCandidato(numero: string): void {
		if (this.ocupado()) {
			return;
		}
		this.numeroDigitado.set(numero.slice(0, this.digitosEsperados()));
	}

	enviarNumero(): void {
		if (!this.numeroValido() || this.ocupado()) {
			return;
		}
		this.registrarNumero.emit(this.numeroDigitado());
	}

	enviarBranco(): void {
		if (this.ocupado()) {
			return;
		}
		this.numeroDigitado.set('');
		this.registrarBranco.emit();
	}
}
