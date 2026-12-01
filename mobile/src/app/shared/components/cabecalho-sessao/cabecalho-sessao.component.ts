import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import {
	IonBackButton,
	IonButton,
	IonButtons,
	IonHeader,
	IonIcon,
	IonTitle,
	IonToolbar,
	ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logOutOutline, peopleOutline, settingsOutline } from 'ionicons/icons';

import { SessionService } from '../../../core/auth/session.service';
import { ROTULO_PERFIL } from '../../../core/types/dominio.types';
import { ModalServidorComponent } from '../modal-servidor/modal-servidor.component';

@Component({
	selector: 'app-cabecalho-sessao',
	templateUrl: './cabecalho-sessao.component.html',
	styleUrls: ['./cabecalho-sessao.component.scss'],
	imports: [IonBackButton, IonButton, IonButtons, IonHeader, IonIcon, IonTitle, IonToolbar],
})
export class CabecalhoSessaoComponent {
	private readonly session = inject(SessionService);
	private readonly router = inject(Router);
	private readonly modalCtrl = inject(ModalController);

	readonly titulo = input.required<string>();
	readonly rotaVoltar = input<string>('');
	readonly mostrarSair = input<boolean>(true);

	readonly usuario = this.session.usuario;
	readonly rotuloPerfil = computed(() => {
		const perfil = this.session.perfil();
		return perfil ? ROTULO_PERFIL[perfil] : '';
	});
	readonly classePerfil = computed(() => {
		switch (this.session.perfil()) {
			case 'CHEFE_SECAO':
				return 'chip-perfil chip-perfil--chefe';
			case 'ELEITOR':
				return 'chip-perfil chip-perfil--eleitor';
			case 'CANDIDATO':
				return 'chip-perfil chip-perfil--candidato';
			default:
				return 'chip-perfil';
		}
	});

	constructor() {
		addIcons({ logOutOutline, peopleOutline, settingsOutline });
	}

	abrirSobre(): void {
		void this.router.navigateByUrl('/sobre');
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
	}

	sair(): void {
		this.session.encerrarSessao();
	}
}
