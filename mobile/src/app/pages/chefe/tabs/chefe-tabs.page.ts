import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { barChartOutline, calendarOutline, peopleOutline, personOutline } from 'ionicons/icons';

@Component({
	selector: 'app-chefe-tabs',
	templateUrl: './chefe-tabs.page.html',
	styleUrls: ['./chefe-tabs.page.scss'],
	imports: [IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
})
export class ChefeTabsPage {
	constructor() {
		addIcons({ barChartOutline, calendarOutline, peopleOutline, personOutline });
	}
}
