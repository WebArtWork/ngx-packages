import {
	EnvironmentProviders,
	inject,
	makeEnvironmentProviders,
	provideAppInitializer,
} from '@angular/core';
import { NGX_FEEDBACK_CONFIG, NgxFeedbackConfig } from './feedback.interface';
import { FeedbackService } from './feedback.service';

/**
 * Sets up the feedback panel: the hotkey listener starts with the app, Firestore and the user are asked for
 * only when the panel opens or someone writes. Place `<ngx-feedback />` once in the root component.
 */
export function provideNgxFeedback(config: NgxFeedbackConfig): EnvironmentProviders {
	return makeEnvironmentProviders([
		{ provide: NGX_FEEDBACK_CONFIG, useValue: config },
		provideAppInitializer(() => {
			inject(FeedbackService);
		}),
	]);
}
