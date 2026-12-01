import type { OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
	IonButton,
	IonButtons,
	IonContent,
	IonHeader,
	IonIcon,
	IonInput,
	IonItem,
	IonLabel,
	IonSpinner,
	IonTitle,
	IonToolbar,
	ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	checkmarkCircleOutline,
	closeOutline,
	pulseOutline,
	refreshOutline,
	saveOutline,
	warningOutline,
} from 'ionicons/icons';

import { environment } from '../../../../environments/environment';
import type { ResultadoTesteServidor } from '../../../core/config/api-config.service';
import { ApiConfigService } from '../../../core/config/api-config.service';

@Component({
	selector: 'app-modal-servidor',
	templateUrl: './modal-servidor.component.html',
	styleUrls: ['./modal-servidor.component.scss'],
	imports: [
		FormsModule,
		IonButton,
		IonButtons,
		IonContent,
		IonHeader,
		IonIcon,
		IonInput,
		IonItem,
		IonLabel,
		IonSpinner,
		IonTitle,
		IonToolbar,
	],
})
export class ModalServidorComponent implements OnInit {
	private readonly apiConfig = inject(ApiConfigService);
	private readonly modalCtrl = inject(ModalController);

	readonly urlPadrao = environment.defaultApiUrl;
	urlDigitada = '';
	readonly testando = signal(false);
	readonly salvando = signal(false);
	readonly erroValidacao = signal<string | null>(null);
	readonly resultadoTeste = signal<ResultadoTesteServidor | null>(null);

	constructor() {
		addIcons({
			checkmarkCircleOutline,
			closeOutline,
			pulseOutline,
			refreshOutline,
			saveOutline,
			warningOutline,
		});
	}

	ngOnInit(): void {
		this.urlDigitada = this.apiConfig.apiUrl();
	}

	fechar(): void {
		void this.modalCtrl.dismiss(null, 'cancel');
	}

	usarPadrao(): void {
		this.urlDigitada = this.urlPadrao;
		this.erroValidacao.set(null);
		this.resultadoTeste.set(null);
	}

	async testar(): Promise<void> {
		this.erroValidacao.set(null);
		this.resultadoTeste.set(null);
		this.testando.set(true);
		try {
			const resultado = await this.apiConfig.testarConexao(this.urlDigitada);
			this.resultadoTeste.set(resultado);
		} finally {
			this.testando.set(false);
		}
	}

	async salvar(): Promise<void> {
		this.erroValidacao.set(null);
		this.salvando.set(true);
		try {
			const salva = await this.apiConfig.salvarUrl(this.urlDigitada);
			await this.modalCtrl.dismiss(salva, 'saved');
		} catch (erro) {
			this.erroValidacao.set(erro instanceof Error ? erro.message : 'Endereço inválido.');
		} finally {
			this.salvando.set(false);
		}
	}
}
