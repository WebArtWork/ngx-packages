import { provideHttpClient, withFetch, withInterceptorsFromDi } from '@angular/common/http';
import {
	EnvironmentProviders,
	inject,
	makeEnvironmentProviders,
	provideEnvironmentInitializer,
} from '@angular/core';
import { CONFIG_TOKEN, Config, DEFAULT_CONFIG } from './core/config.interface';
import { MetaService } from './meta/meta.service';

export function provideNgxCore(config: Config = DEFAULT_CONFIG): EnvironmentProviders {
	return makeEnvironmentProviders([
		{ provide: CONFIG_TOKEN, useValue: config },
		provideHttpClient(withFetch(), withInterceptorsFromDi()),
		// MetaService follows route changes from its constructor, so it must exist before the first
		// navigation; otherwise route meta (applyFromRoutes) applies only after something injects it.
		...(config.meta && config.meta.applyFromRoutes !== false
			? [provideEnvironmentInitializer(() => void inject(MetaService))]
			: []),
	]);
}
