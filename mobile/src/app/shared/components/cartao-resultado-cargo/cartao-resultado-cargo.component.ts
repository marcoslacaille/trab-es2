import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { ribbonOutline, trophyOutline } from 'ionicons/icons';

import type { ResultadoCargoResposta } from '../../../core/types/dominio.types';
import { ROTULO_CARGO, ROTULO_SITUACAO_CARGO } from '../../../core/types/dominio.types';
import { formatarNumeroBr } from '../../utils/validadores.util';

@Component({
	selector: 'app-cartao-resultado-cargo',
	templateUrl: './cartao-resultado-cargo.component.html',
	styleUrls: ['./cartao-resultado-cargo.component.scss'],
	imports: [IonIcon],
})
export class CartaoResultadoCargoComponent {
	readonly resultado = input.required<ResultadoCargoResposta>();
	readonly tipo = input.required<'PARCIAL' | 'FINAL'>();

	readonly nomeCargo = computed(() => ROTULO_CARGO[this.resultado().cargo]);
	readonly rotuloSituacao = computed(() => {
		const res = this.resultado();
		if (res.situacao === 'DEFINIDO' && res.criterio === 'DESEMPATE_POR_IDADE') {
			return 'Desempate por idade';
		}
		if (res.situacao === 'DEFINIDO' && this.tipo() === 'PARCIAL') {
			return 'Liderança parcial';
		}
		return ROTULO_SITUACAO_CARGO[res.situacao];
	});

	constructor() {
		addIcons({ ribbonOutline, trophyOutline });
	}

	larguraBarra(percentualTexto: string): string {
		const valor = Number.parseFloat(percentualTexto);
		if (Number.isNaN(valor) || valor < 0) {
			return '0%';
		}
		return `${Math.min(100, valor)}%`;
	}

	ehMaisVotado(numero: string): boolean {
		return this.resultado().mais_votado?.numero === numero;
	}

	formatarContagem(valor: number): string {
		return formatarNumeroBr(valor);
	}

	formatarPercentual(percentualTexto: string): string {
		const limpo = percentualTexto.trim();
		const numerico = Number.parseFloat(limpo);
		if (Number.isNaN(numerico)) {
			return `${limpo.replace('.', ',')}%`;
		}
		return `${numerico.toLocaleString('pt-BR', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		})}%`;
	}
}
