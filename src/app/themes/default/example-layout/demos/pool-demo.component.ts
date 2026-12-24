import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ExampleLayoutController } from '../../../../core/presentation/example-layout.controller';
import { DefaultButton } from '../../primitives/default-button.component';

/** Lesson 10: four workers share a queue of tasks until it is empty. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-pool-demo',
  host: { class: 'e-demo-body' },
  imports: [DefaultButton],
  template: `
    <div class="e-send">
      <default-button variant="solid" [disabled]="ctl.poolRunning()" (pressed)="ctl.runPool()">
        {{
          ctl.poolRunning()
            ? 'Procesando… ' + ctl.poolProcessed() + '/' + ctl.poolTaskCount
            : 'Procesar la cola'
        }}
      </default-button>
      @if (ctl.poolTasks().length && !ctl.poolRunning()) {
        <default-button (pressed)="ctl.resetPool()">Reiniciar</default-button>
      }
    </div>

    @if (ctl.poolTasks().length) {
      <div class="e-group">
        <p class="e-lim-cpu">La cola: {{ ctl.poolProcessed() }} / {{ ctl.poolTaskCount }} hechas</p>
        <div class="e-pool-queue">
          @for (task of ctl.poolTasks(); track task.id) {
            <span class="e-pool-task" [attr.data-state]="task.state">
              {{ task.state === 'done' ? '✓' : task.state === 'error' ? '✗' : 'T' + task.id }}
            </span>
          }
        </div>
      </div>

      <div class="e-group">
        <p class="e-lim-cpu">El equipo: {{ ctl.poolSize() }} workers</p>
        <div class="e-pool-slots">
          @for (slot of ctl.poolSlots(); track slot.id) {
            <div class="e-pool-slot" [attr.data-busy]="slot.busy">
              <span class="e-pool-slot-w">W{{ slot.id }}</span>
              <span class="e-pool-slot-task">{{ slot.busy ? 'T' + slot.taskId : 'libre' }}</span>
              <span class="e-pool-slot-x">hizo {{ slot.processed }}</span>
            </div>
          }
        </div>
      </div>

      <p class="pp-callout e-foot">
        Con un equipo: {{ ctl.workersCreated() }} workers hacen las {{ ctl.poolTaskCount }} tareas.
      </p>
      <p class="pp-callout e-foot e-danger">
        Sin equipo serían {{ ctl.spawnedWithoutPool }} workers, uno por tarea, y cada uno cuesta
        crearlo.
      </p>
    } @else {
      <p class="e-hint">
        Hay 24 tareas y 4 workers. Tocá «Procesar la cola»: cuando un worker termina una tarea,
        agarra la siguiente, hasta que no queda ninguna.
      </p>
    }
  `,
  styles: `
    .e-pool-queue {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .e-pool-task {
      min-width: 32px;
      height: 24px;
      display: grid;
      place-items: center;
      padding: 0 5px;
      border: 1px solid var(--pp-line-strong);
      border-radius: 6px;
      background: var(--pp-well);
      color: var(--ink-muted);
      font-size: 11px;
      font-weight: 600;
    }
    .e-pool-task[data-state='running'] {
      border-color: var(--ink);
      background: var(--pp-violet-2);
      box-shadow: 1px 1.5px 0 var(--ink);
      color: var(--ink);
      font-weight: 800;
    }
    .e-pool-task[data-state='done'] {
      border-color: var(--pp-ink-2);
      background: var(--pp-green);
      color: var(--ink);
      font-weight: 800;
    }
    .e-pool-task[data-state='error'] {
      border-color: var(--pp-red-ink);
      background: var(--pp-red);
      color: var(--pp-red-ink);
    }
    .e-pool-slots {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      /* Lugar para la sombra dura del slot ocupado. */
      padding-bottom: 3px;
    }
    .e-pool-slot {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 8px 10px;
      border: 1px solid var(--pp-line-strong);
      border-radius: 10px;
      background: var(--pp-well);
      font-size: 12px;
    }
    .e-pool-slot[data-busy='true'] {
      border-color: var(--ink);
      background: var(--pp-violet);
      box-shadow: var(--pp-pop);
    }
    .e-pool-slot-w {
      font-weight: 800;
    }
    .e-pool-slot-task {
      font-weight: 600;
    }
    .e-pool-slot-x {
      color: var(--ink-muted);
    }
    @container e-demo (max-width: 420px) {
      .e-pool-slot {
        padding: 7px 8px;
      }
    }
  `,
})
export class PoolDemo {
  protected readonly ctl = inject(ExampleLayoutController);
}
