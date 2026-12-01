import { Component } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

@Component({
	selector: 'app-root',
	templateUrl: 'app.component.html',
	styleUrls: ['app.component.scss'],
	imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
	irParaConteudoPrincipal(evento: Event): void {
		evento.preventDefault();
		const alvo =
			document.querySelector<HTMLElement>(
				'ion-router-outlet .ion-page:not(.ion-page-hidden) ion-content',
			) ?? document.getElementById('conteudo-principal');
		if (!alvo) {
			return;
		}
		if (!alvo.hasAttribute('tabindex')) {
			alvo.setAttribute('tabindex', '-1');
		}
		alvo.focus();
	}
}
