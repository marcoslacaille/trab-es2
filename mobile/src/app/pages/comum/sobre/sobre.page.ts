import { Component, computed, inject } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { codeSlashOutline, personCircleOutline, schoolOutline } from 'ionicons/icons';

import { SessionService } from '../../../core/auth/session.service';
import { INTEGRANTES_GRUPO } from '../../../core/types/dominio.types';
import { CabecalhoSessaoComponent } from '../../../shared/components/cabecalho-sessao/cabecalho-sessao.component';

@Component({
	selector: 'app-sobre',
	templateUrl: './sobre.page.html',
	styleUrls: ['./sobre.page.scss'],
	imports: [CabecalhoSessaoComponent, IonContent, IonIcon],
})
export class SobrePage {
	private readonly session = inject(SessionService);

	readonly integrantes = INTEGRANTES_GRUPO;
	readonly rotaVoltar = computed(() =>
		this.session.estaAutenticado() ? this.session.rotaInicialDoPerfil() : '/login',
	);

	constructor() {
		addIcons({ codeSlashOutline, personCircleOutline, schoolOutline });
	}
}
