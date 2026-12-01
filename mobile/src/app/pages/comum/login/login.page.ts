import type { OnInit } from '@angular/core';
import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
	IonButton,
	IonContent,
	IonIcon,
	IonInput,
	IonItem,
	IonSpinner,
	ModalController,
	NavController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	keyOutline,
	logInOutline,
	peopleOutline,
	serverOutline,
	shieldCheckmarkOutline,
} from 'ionicons/icons';
import { firstValueFrom } from 'rxjs';

import { SessionService } from '../../../core/auth/session.service';
import { ApiConfigService } from '../../../core/config/api-config.service';
import { ErrorMapperService } from '../../../core/errors/error-mapper.service';
import { AuthService } from '../../../services/auth.service';
import { ModalServidorComponent } from '../../../shared/components/modal-servidor/modal-servidor.component';
import { focarPrimeiroCampoInvalido } from '../../../shared/utils/validadores.util';

@Component({
	selector: 'app-login',
	templateUrl: './login.page.html',
	styleUrls: ['./login.page.scss'],
	imports: [IonButton, IonContent, IonIcon, IonInput, IonItem, IonSpinner, ReactiveFormsModule, RouterLink],
})
export class LoginPage implements OnInit {
	private readonly fb = inject(FormBuilder);
	private readonly authService = inject(AuthService);
	private readonly session = inject(SessionService);
	private readonly apiConfig = inject(ApiConfigService);
	private readonly errorMapper = inject(ErrorMapperService);
	private readonly router = inject(Router);
	private readonly navCtrl = inject(NavController, { optional: true });
	private readonly modalCtrl = inject(ModalController);
	private readonly elRef = inject(ElementRef<HTMLElement>);

	readonly apiUrl = this.apiConfig.apiUrl;
	readonly entrando = signal(false);
	readonly erroLogin = signal<string | null>(null);
	readonly ehErroRede = signal(false);
	readonly avisoSessao = signal<string | null>(null);

	readonly form = this.fb.nonNullable.group({
		cpf: ['', [Validators.required, Validators.minLength(11)]],
		senha: ['', [Validators.required]],
	});

	constructor() {
		addIcons({
			keyOutline,
			logInOutline,
			peopleOutline,
			serverOutline,
			shieldCheckmarkOutline,
		});
	}

	ngOnInit(): void {
		const aviso = this.session.consumirAvisoSessao();
		if (aviso) {
			this.avisoSessao.set(aviso);
		}
		if (this.session.estaAutenticado()) {
			void this.router.navigateByUrl(this.session.rotaInicialDoPerfil(), { replaceUrl: true });
		}
	}

	ionViewWillEnter(): void {
		const aviso = this.session.consumirAvisoSessao();
		if (aviso) {
			this.avisoSessao.set(aviso);
		}
	}

	async entrar(): Promise<void> {
		this.erroLogin.set(null);
		this.ehErroRede.set(false);
		this.avisoSessao.set(null);

		if (this.form.invalid) {
			this.form.markAllAsTouched();
			this.erroLogin.set('Informe o CPF e a senha para entrar.');
			focarPrimeiroCampoInvalido(this.elRef.nativeElement);
			return;
		}

		this.entrando.set(true);
		try {
			const { cpf, senha } = this.form.getRawValue();
			const resposta = await firstValueFrom(this.authService.login(cpf, senha));
			this.form.controls.senha.setValue('');
			const destino = this.session.rotaInicialDoPerfil(resposta.usuario.perfil);
			if (this.navCtrl) {
				await this.navCtrl.navigateRoot(destino, { animated: false });
			} else {
				await this.router.navigateByUrl(destino, { replaceUrl: true });
			}
		} catch (erro) {
			const mapeado = this.errorMapper.mapear(erro);
			this.erroLogin.set(mapeado.mensagem);
			this.ehErroRede.set(mapeado.ehErroRede);
		} finally {
			this.entrando.set(false);
		}
	}

	async abrirServidor(): Promise<void> {
		const modal = await this.modalCtrl.create({
			component: ModalServidorComponent,
		});
		await modal.present();
		const { role } = await modal.onDidDismiss();
		if (role === 'saved') {
			this.erroLogin.set(null);
			this.ehErroRede.set(false);
		}
	}
}
