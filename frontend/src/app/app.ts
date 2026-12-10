import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Avisos } from './compartido/avisos';

@Component({
  selector: 'pb-raiz',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Avisos],
  template: `<router-outlet /><pb-avisos />`,
})
export class Raiz {}
