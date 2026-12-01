import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, calendarOutline, personOutline, ribbonOutline } from 'ionicons/icons';

@Component({
	selector: 'app-candidato-tabs',
	templateUrl: './candidato-tabs.page.html',
	styleUrls: ['./candidato-tabs.page.scss'],
	imports: [IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
})
export class CandidatoTabsPage {
	constructor() {
		addIcons({ barChartOutline, calendarOutline, personOutline, ribbonOutline });
	}
}
