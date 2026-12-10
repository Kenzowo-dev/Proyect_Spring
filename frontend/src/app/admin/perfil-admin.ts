import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PerfilForm } from '../compartido/perfil-form';

@Component({
  selector: 'pb-perfil-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PerfilForm],
  template: `
    <div class="pagina-admin">
      <header class="cabecera-admin">
        <div>
          <h1>Mi perfil</h1>
          <p>Tus datos de acceso al panel.</p>
        </div>
      </header>
      <pb-perfil-form />
    </div>
  `,
})
export class PerfilAdmin {}
