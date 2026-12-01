import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, calendarOutline, checkboxOutline, personOutline } from 'ionicons/icons';

@Component({
	selector: 'app-eleitor-tabs',
	templateUrl: './eleitor-tabs.page.html',
	styleUrls: ['./eleitor-tabs.page.scss'],
	imports: [IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
})
export class EleitorTabsPage {
	constructor() {
		addIcons({ barChartOutline, calendarOutline, checkboxOutline, personOutline });
	}
}
