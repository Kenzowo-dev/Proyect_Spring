import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { rutas } from './app.routes';
import { erroresInterceptor, tokenInterceptor } from './core/interceptores';

export const configuracion: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // El interceptor de token va primero: así el de errores ve la cabecera Authorization.
    provideHttpClient(withFetch(), withInterceptors([tokenInterceptor, erroresInterceptor])),
    provideRouter(
      rutas,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
  ],
};
