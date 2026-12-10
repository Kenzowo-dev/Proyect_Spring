import { bootstrapApplication } from '@angular/platform-browser';
import { Raiz } from './app/app';
import { configuracion } from './app/app.config';

bootstrapApplication(Raiz, configuracion).catch(error => console.error(error));
