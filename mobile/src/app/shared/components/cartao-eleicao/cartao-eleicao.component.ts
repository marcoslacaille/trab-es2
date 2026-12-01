import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	barChartOutline,
	calendarOutline,
	checkboxOutline,
	createOutline,
	lockClosedOutline,
	lockOpenOutline,
	peopleOutline,
	timeOutline,
	trophyOutline,
} from 'ionicons/icons';

import type { EleicaoResposta, Perfil } from '../../../core/types/dominio.types';
import { ROTULO_STATUS_ELEICAO, temLinkEleicao } from '../../../core/types/dominio.types';
import { formatarDataBr, formatarHoraCurta } from '../../utils/validadores.util';

export type AcaoCartaoEleicao = 'abrir' | 'encerrar';

@Component({
	selector: 'app-cartao-eleicao',
	templateUrl: './cartao-eleicao.component.html',
	styleUrls: ['./cartao-eleicao.component.scss'],
	imports: [IonButton, IonIcon, RouterLink],
})
export class CartaoEleicaoComponent {
	readonly eleicao = input.required<EleicaoResposta>();
	readonly perfil = input<Perfil | null>(null);
	readonly ocupado = input<boolean>(false);

	readonly acao = output<AcaoCartaoEleicao>();

	readonly rotuloStatus = computed(() => ROTULO_STATUS_ELEICAO[this.eleicao().status]);
	readonly classeStatus = computed(() => {
		switch (this.eleicao().status) {
			case 'AGENDADA':
				return 'chip-status chip-status--agendada';
			case 'ABERTA':
				return 'chip-status chip-status--aberta';
			case 'ENCERRADA':
				return 'chip-status chip-status--encerrada';
		}
	});
	readonly dataFormatada = computed(() => formatarDataBr(this.eleicao().data));
	readonly janelaFormatada = computed(
		() =>
			`${formatarHoraCurta(this.eleicao().horario_abertura)} às ${formatarHoraCurta(this.eleicao().horario_encerramento)}`,
	);

	// Ações do Chefe e da Apuração são habilitadas diretamente pelos links HATEOAS da API.
	readonly podeEditar = computed(() => temLinkEleicao(this.eleicao(), 'editar'));
	readonly podeCandidaturas = computed(() => temLinkEleicao(this.eleicao(), 'candidaturas'));
	readonly podeAbrir = computed(() => temLinkEleicao(this.eleicao(), 'abrir'));
	readonly podeEncerrar = computed(() => temLinkEleicao(this.eleicao(), 'encerrar'));
	readonly podeParcial = computed(() => temLinkEleicao(this.eleicao(), 'apuracao-parcial'));
	readonly podeResultado = computed(() => temLinkEleicao(this.eleicao(), 'resultado'));
	// Para o Eleitor, o botão Votar fica acessível em qualquer status para a API responder 409 quando fechada.
	readonly mostrarVotarEleitor = computed(() => this.perfil() === 'ELEITOR');

	readonly rotaApuracao = computed(() => {
		switch (this.perfil()) {
			case 'CHEFE_SECAO':
				return '/chefe/tabs/apuracao';
			case 'ELEITOR':
				return '/eleitor/tabs/apuracao';
			case 'CANDIDATO':
				return '/candidato/tabs/apuracao';
			default:
				return '/login';
		}
	});

	constructor() {
		addIcons({
			barChartOutline,
			calendarOutline,
			checkboxOutline,
			createOutline,
			lockClosedOutline,
			lockOpenOutline,
			peopleOutline,
			timeOutline,
			trophyOutline,
		});
	}
}
