import { Component, input, output } from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
	alertCircleOutline,
	cloudOfflineOutline,
	refreshOutline,
	searchOutline,
	settingsOutline,
} from 'ionicons/icons';

export type TipoEstadoTela = 'carregando' | 'erro' | 'vazio' | 'pronto';

@Component({
	selector: 'app-estado-tela',
	templateUrl: './estado-tela.component.html',
	styleUrls: ['./estado-tela.component.scss'],
	imports: [IonButton, IonIcon, IonSpinner],
})
export class EstadoTelaComponent {
	readonly estado = input.required<TipoEstadoTela>();
	readonly mensagemCarregando = input<string>('Carregando dados da API...');
	readonly tituloErro = input<string>('Não foi possível carregar');
	readonly mensagemErro = input<string>('');
	readonly codigoErro = input<string>('');
	readonly ehErroRede = input<boolean>(false);
	readonly tituloVazio = input<string>('Nenhum dado encontrado');
	readonly mensagemVazio = input<string>('Não há registros correspondentes no momento.');
	readonly rotuloAcaoVazio = input<string>('');

	readonly tentarNovamente = output<void>();
	readonly abrirServidor = output<void>();
	readonly acaoVazio = output<void>();

	constructor() {
		addIcons({
			alertCircleOutline,
			cloudOfflineOutline,
			refreshOutline,
			searchOutline,
			settingsOutline,
		});
	}
}
