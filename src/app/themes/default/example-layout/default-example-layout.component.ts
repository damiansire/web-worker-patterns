import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  signal,
  viewChild,
  ElementRef,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { ThemeService } from '../../../theming/theme.service';
import { CloneCostChartComponent } from '../../../ui-primitives/clone-cost-chart.component';
import { DefaultButton } from '../primitives/default-button.component';
import { DefaultCodeBlock } from '../primitives/default-code-block.component';
import { DefaultCodeFlavor } from '../primitives/default-code-flavor.component';
import { DefaultPulseMonitor } from '../primitives/default-pulse-monitor.component';
import { findLevel, levelCrumb, nextLevel, previousLesson } from '../story/story.levels';

/**
 * Default example layout: a lesson of the course (the levels that are not played in a
 * scene). A sheet with its header (where it is, its story name, the example title) and,
 * if it fits, two columns: on the left what you try (the demo and, below, its code in
 * JavaScript or in Angular); on the right what you read (what it is about, the new words,
 * the key points). At the foot, the next lesson. Narrow: a single column, with the
 * explanation before the demo. The pieces (card, button, tag, callout) are the `pp-*` kit.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  selector: 'default-example-layout',
  imports: [
    RouterLink,
    DefaultButton,
    DefaultCodeBlock,
    DefaultCodeFlavor,
    DefaultPulseMonitor,
    CloneCostChartComponent,
  ],
  providers: [ExampleLayoutController],
  template: `
    <article class="e-ex">
      <div class="e-sheet">
        @if (example(); as ex) {
          <header class="e-head">
            @if (where(); as crumb) {
              <p class="e-crumb">{{ crumb }}</p>
            }
            <div class="e-title-row">
              <div>
                <h1 class="e-title">{{ level()?.title ?? content()?.title ?? ex.id }}</h1>
                <!-- The example title becomes the subtitle when the h1 is the story name. -->
                @if (level() && content()?.title; as exampleTitle) {
                  <p class="e-subtitle">{{ exampleTitle }}</p>
                }
              </div>
              <ul class="e-tags" aria-label="Sobre esta lección">
                <li class="pp-tag pp-tag--sand">lección</li>
                <li class="pp-tag pp-tag--mint">para leer y probar</li>
              </ul>
            </div>
          </header>

          @if (ex.workerFactory || ex.sharedWorkerFactory || content()) {
            <div class="e-cols">
              <div class="e-col-demo">
                <!-- @boundary aísla la demo: si algo tira al dibujarla, cae el @error
                     de abajo y el resto de la página (texto, código) sigue en pie. -->
                @boundary {
                  <!-- tabindex=-1: destino del foco al reintentar (no entra en el orden de Tab). -->
                  <div
                    class="pp-card e-demo"
                    tabindex="-1"
                    role="region"
                    aria-label="Demo interactiva"
                    [class.e-demo--back]="demoBack()"
                  >
                    <h2 class="e-card-title">Probalo</h2>
                    @switch (ex.demo) {
                      @case ('message-exchange') {
                        @if (exchangeError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }
                        <div class="e-send">
                          <input
                            #msg
                            class="e-input"
                            value="hola"
                            placeholder="escribí un mensaje…"
                            aria-label="Mensaje para enviar al worker"
                            (keyup.enter)="send(msg.value); msg.value = ''"
                          />
                          <default-button
                            variant="solid"
                            [disabled]="pending()"
                            (pressed)="send(msg.value); msg.value = ''"
                          >
                            Enviar
                          </default-button>
                          @if (messages().length) {
                            <default-button (pressed)="resetExchange()">Reiniciar</default-button>
                          }
                        </div>
                        @if (messages().length) {
                          <div class="e-dialogue">
                            @for (m of messages(); track m.direction + m.id) {
                              <div class="e-msg" [attr.data-dir]="m.direction">
                                <p class="e-msg-line">
                                  <span class="e-msg-who">{{
                                    m.direction === 'out' ? 'Main →' : '← Worker'
                                  }}</span>
                                  <span class="e-msg-text">{{ m.text }}</span>
                                  @if (m.meta) {
                                    <span class="e-msg-meta"> · {{ m.meta }}</span>
                                  }
                                </p>
                                @if (m.roundTripMs != null) {
                                  <p class="e-msg-rt">
                                    ida y vuelta: {{ fmtMs(m.roundTripMs) }} ms
                                  </p>
                                }
                              </div>
                            }
                            @if (pending()) {
                              <div class="e-msg e-msg-wait" data-dir="in">
                                <p class="e-msg-line">
                                  <span class="e-msg-who">← Worker</span>
                                  <span class="e-msg-text">procesando…</span>
                                </p>
                              </div>
                            }
                          </div>
                          <p class="e-hint">
                            El primero suele tardar más: incluye arrancar el worker. Mandá otro y
                            compará.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Mandá un mensaje: sale hacia el worker (→) y él contesta (←) con el
                            mismo texto en mayúsculas.
                          </p>
                        }
                      }

                      @case ('offload') {
                        @if (computeError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }

                        <div class="e-pat">
                          <!-- La cara de main: durazno mientras late, roja y tiesa si se congela. -->
                          <svg
                            class="e-pat-face"
                            viewBox="0 0 40 40"
                            aria-hidden="true"
                            [attr.data-phase]="computePhase()"
                          >
                            <circle cx="19" cy="19" r="16" />
                            @if (computePhase() === 'main') {
                              <path d="M11 13.5l5 5m0-5l-5 5M22 13.5l5 5m0-5l-5 5M13 26.5h12" />
                            } @else {
                              <path d="M14 14.5v3.6M24 14.5v3.6M12.5 23c3.4 4.6 9.6 4.6 13 0" />
                            }
                          </svg>
                          <div class="e-pat-id">
                            <div class="e-pat-name">Main</div>
                            <div
                              class="pp-tag e-pat-st"
                              [class.pp-tag--green]="computePhase() === 'idle'"
                              [class.pp-tag--violet]="computePhase() === 'worker'"
                              [class.pp-tag--red]="computePhase() === 'main'"
                              [attr.data-phase]="computePhase()"
                            >
                              @switch (computePhase()) {
                                @case ('worker') {
                                  libre · un worker calcula aparte
                                }
                                @case ('main') {
                                  CONGELADO · nada responde
                                }
                                @default {
                                  tranquilo · la página responde
                                }
                              }
                            </div>
                          </div>
                        </div>

                        <default-pulse-monitor />

                        <div class="e-nrow">
                          <label class="e-nlabel" for="e-n">Contar los números primos hasta</label>
                          <input
                            #n
                            id="e-n"
                            class="e-input-n"
                            type="number"
                            value="500000"
                            min="10000"
                            step="100000"
                          />
                          <span class="e-nhint">más alto, más tiempo congelado</span>
                        </div>

                        <div class="e-two">
                          <default-button
                            variant="solid"
                            [disabled]="computePhase() !== 'idle'"
                            (pressed)="computeWorker(n.value)"
                          >
                            Que lo haga un worker
                          </default-button>
                          <default-button
                            [disabled]="computePhase() !== 'idle'"
                            (pressed)="computeMain(n.value)"
                          >
                            Que lo haga main
                          </default-button>
                        </div>

                        @if (computePhase() === 'worker') {
                          <p class="pp-callout e-foot">
                            Calculando en otro hilo… {{ fmtNum(liveMs()) }} ms. Mirá el pulso: no se
                            corta.
                          </p>
                        }
                        <!-- The two results stay side by side: comparing them is the lesson. -->
                        @if (computePhase() !== 'worker' && workerResult(); as r) {
                          <p class="pp-callout pp-callout--green e-foot e-ok">
                            <span class="e-ok-mark">✓</span> <b>Con el worker:</b>
                            {{ fmtNum(r.count) }} primos en {{ fmtNum(r.ms) }} ms, contando lo que
                            tardó en arrancar. La página nunca se congeló.
                            @if (!mainResult()) {
                              Ahora probá con main.
                            }
                          </p>
                        }
                        @if (mainResult(); as r) {
                          <p class="pp-callout e-foot e-danger">
                            <span class="e-bad-mark">✗</span> <b>Con main:</b>
                            {{ fmtNum(r.count) }} primos en {{ fmtNum(r.ms) }} ms, y la página
                            estuvo congelada todo ese tiempo.
                            @if (!workerResult()) {
                              Ahora probá con el worker.
                            }
                          </p>
                        }
                        @if (computePhase() !== 'worker' && !workerResult() && !mainResult()) {
                          <p class="e-hint">
                            La misma cuenta, de dos formas. Elegí una y mirá el pulso: es lo que
                            main alcanza a dibujar.
                          </p>
                        }
                      }

                      @case ('offscreen-canvas') {
                        @if (!ocSupported()) {
                          <p class="pp-callout e-foot e-danger">
                            Demo simulada: este navegador no tiene OffscreenCanvas, así que los dos
                            relojes los dibuja main.
                          </p>
                        }
                        <div class="e-oc-ctl">
                          <default-button
                            variant="solid"
                            [disabled]="ocRunning()"
                            (pressed)="ocStart()"
                            >Iniciar los relojes</default-button
                          >
                          <default-button
                            [disabled]="!ocRunning() || ocBlocked()"
                            (pressed)="ocBlock()"
                            >Congelar a main 2,5 s</default-button
                          >
                        </div>
                        <div class="e-cmp">
                          <section class="e-col e-col--worker">
                            <h3>En un worker</h3>
                            <p class="e-sub">lo dibuja otro hilo</p>
                            <div class="e-oc-frame">
                              <canvas
                                #ocWorker
                                class="e-oc-canvas"
                                width="240"
                                height="240"
                                role="img"
                                [attr.aria-label]="
                                  ocRunning()
                                    ? 'Reloj animado por un worker, fluido'
                                    : 'Reloj del worker, detenido'
                                "
                              ></canvas>
                            </div>
                            <p class="pp-callout e-foot">
                              {{
                                ocRunning()
                                  ? ocWorkerFps() + ' cuadros por segundo'
                                  : 'Tocá «Iniciar los relojes».'
                              }}
                            </p>
                          </section>
                          <section class="e-col e-col--main">
                            <h3>En main</h3>
                            <p class="e-sub">lo dibuja el hilo de la página</p>
                            <div class="e-oc-frame" [class.e-oc-dead]="ocBlocked()">
                              <canvas
                                #ocMain
                                class="e-oc-canvas"
                                width="240"
                                height="240"
                                role="img"
                                [attr.aria-label]="
                                  ocBlocked()
                                    ? 'Reloj del main, congelado'
                                    : 'Reloj animado por main'
                                "
                              ></canvas>
                            </div>
                            @if (ocBlocked()) {
                              <p class="pp-callout e-foot e-danger" aria-live="polite">
                                Main congelado: no dibuja nada.
                              </p>
                            } @else if (ocSkipped()) {
                              <p class="pp-callout e-foot e-danger">
                                Al volver se había perdido {{ fmtNum(ocSkipped()) }} cuadros.
                              </p>
                            } @else {
                              <p class="pp-callout e-foot">
                                {{
                                  ocRunning()
                                    ? ocMainFps() + ' cuadros por segundo'
                                    : 'Tocá «Iniciar los relojes».'
                                }}
                              </p>
                            }
                          </section>
                        </div>
                      }

                      @case ('error-handling') {
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="errorBusy()"
                            (pressed)="sendOk()"
                          >
                            Enviar JSON válido
                          </default-button>
                          <default-button [disabled]="errorBusy()" (pressed)="sendFail()"
                            >Enviar JSON roto</default-button
                          >
                          @if (errorEvents().length) {
                            <default-button (pressed)="resetErrors()">Reiniciar</default-button>
                          }
                        </div>
                        @if (errorEvents().length) {
                          <div class="e-dialogue">
                            @for (ev of errorEvents(); track ev.id) {
                              <div class="e-evt" [attr.data-status]="ev.status">
                                <p class="e-evt-line">
                                  <span class="e-evt-mark">{{
                                    ev.status === 'ok' ? '✓' : '✗'
                                  }}</span>
                                  <code class="e-evt-in">{{ ev.input }}</code>
                                </p>
                                @if (ev.status === 'ok') {
                                  <p class="e-evt-text">Bien leído: tiene {{ ev.keys }} claves.</p>
                                } @else {
                                  <p class="e-evt-text e-evt-err">{{ ev.message }}</p>
                                }
                              </div>
                            }
                          </div>
                          <p class="pp-callout e-foot">
                            La página sigue andando y el worker también: podés mandarle más.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Un JSON es un texto con datos. Mandá uno válido (✓ cuenta sus claves) y
                            después uno roto (✗ el error le llega a main).
                          </p>
                        }
                      }

                      @case ('lifecycle') {
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="lifeStatus() === 'running'"
                            (pressed)="startLife()"
                          >
                            Iniciar tarea
                          </default-button>
                          <default-button
                            [disabled]="lifeStatus() !== 'running'"
                            (pressed)="terminateLife()"
                          >
                            Terminar
                          </default-button>
                          @if (lifeStatus() !== 'idle') {
                            <default-button (pressed)="resetLife()">Reiniciar</default-button>
                          }
                        </div>

                        <div class="e-meter">
                          <div class="e-bar" [attr.data-status]="lifeStatus()">
                            <div class="e-bar-fill" [style.width.%]="lifePct()"></div>
                          </div>
                          @if (lifeSteps()) {
                            <p class="e-bar-label">paso {{ lifeStep() }} de {{ lifeSteps() }}</p>
                          }
                        </div>

                        @switch (lifeStatus()) {
                          @case ('idle') {
                            <p class="e-hint">
                              Iniciá la tarea: el worker avanza de a un paso. Tocá Terminar antes de
                              que llegue al final y mirá qué pasa.
                            </p>
                          }
                          @case ('running') {
                            <p class="pp-callout e-foot">
                              El worker está trabajando y cuenta por qué paso va.
                            </p>
                          }
                          @case ('terminated') {
                            <p class="pp-callout e-foot e-danger">
                              Lo cortaste en el paso {{ lifeStep() }} de {{ lifeSteps() }}. Lo que
                              estaba haciendo se perdió y ese worker ya no existe: «Iniciar tarea»
                              crea otro.
                            </p>
                          }
                          @case ('done') {
                            <p class="pp-callout e-foot">
                              Llegó al final, {{ lifeSteps() }} de {{ lifeSteps() }}, y se cerró
                              solo con close().
                            </p>
                          }
                        }
                      }

                      @case ('transferable') {
                        <p class="e-bar-label">Lo que se manda: {{ transferMb }} MB de datos</p>
                        @if (transferError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }

                        <div class="e-cmp">
                          <section class="e-col">
                            <h3>Transferir</h3>
                            <p class="e-sub">cambia de dueño, sin copiar</p>
                            <default-button
                              variant="solid"
                              [disabled]="transferBusy()"
                              (pressed)="runTransfer()"
                            >
                              Transferir los datos
                            </default-button>
                            @if (transferResult(); as r) {
                              <p class="pp-callout e-foot">
                                <span class="e-ok-mark">✓</span> ida y vuelta: {{ fmtMs(r.ms) }} ms,
                                sin copiar nada
                              </p>
                              <p class="pp-callout e-foot e-danger">
                                A main no le quedó nada: 0 bytes. Ahora son del worker.
                              </p>
                            } @else {
                              <p class="e-hint">
                                Se entregan los datos tal cual. Es rápido, pero main se queda sin
                                ellos.
                              </p>
                            }
                          </section>

                          <section class="e-col">
                            <h3>Copiar</h3>
                            <p class="e-sub">lo que hace postMessage si no le decís nada</p>
                            <default-button [disabled]="transferBusy()" (pressed)="runClone()"
                              >Copiar los datos</default-button
                            >
                            @if (cloneResult(); as r) {
                              <p class="pp-callout e-foot">
                                ida y vuelta: {{ fmtMs(r.ms) }} ms. Copió {{ r.mb }} MB al ir y otra
                                vez al volver
                              </p>
                              <p class="pp-callout e-foot">
                                Main conserva los suyos: {{ r.mb }} MB.
                              </p>
                            } @else {
                              <p class="e-hint">
                                Viaja una copia entera. Main se queda con los suyos, pero copiar
                                lleva tiempo.
                              </p>
                            }
                          </section>
                        </div>
                      }

                      @case ('shared-worker') {
                        <div class="e-sw-banner">
                          <span class="pp-tag pp-tag--violet e-sw-id"
                            >un solo worker: {{ swInstanceId() || '…' }}</span
                          >
                          <span class="pp-tag pp-tag--mint e-sw-clients"
                            >clientes conectados: {{ swClients() }}</span
                          >
                          @if (!swSupported()) {
                            <span class="pp-tag pp-tag--red e-sw-sim"
                              >demo simulada: este navegador no tiene SharedWorker</span
                            >
                          }
                        </div>
                        <div class="e-cmp">
                          @for (panel of swPanels(); track panel.label) {
                            <section class="e-col">
                              <h3>Conexión {{ panel.label }}</h3>
                              <p class="e-sub">como si fuera otra pestaña</p>
                              <div class="e-sw-count">{{ swCount() }}</div>
                              <div class="e-send">
                                <default-button variant="solid" (pressed)="swInc(panel.label)"
                                  >+1</default-button
                                >
                                <default-button (pressed)="swReset(panel.label)"
                                  >A cero</default-button
                                >
                                @if (swPanels().length > 1) {
                                  <default-button (pressed)="swClose(panel.label)"
                                    >Cerrar</default-button
                                  >
                                }
                              </div>
                              @if (panel.logs.length) {
                                <div class="e-dialogue">
                                  @for (log of panel.logs.slice(-4); track log.id) {
                                    <div class="e-evt" data-status="ok">
                                      <p class="e-evt-line">
                                        la conexión <span class="e-evt-in">{{ log.by }}</span> lo
                                        dejó en
                                        {{ log.count }}
                                      </p>
                                    </div>
                                  }
                                </div>
                              } @else {
                                <p class="e-hint">
                                  Sumá acá y mirá los otros paneles: cambian todos, porque es la
                                  misma cuenta.
                                </p>
                              }
                            </section>
                          }
                        </div>
                        <default-button (pressed)="swAdd()">Abrir otra conexión</default-button>
                      }

                      @case ('worker-limits') {
                        <p class="e-lim-cpu">
                          Tu computadora: {{ hardwareConcurrency() }} núcleos, según el navegador
                        </p>
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="limitRunning()"
                            (pressed)="runLimits()"
                          >
                            {{
                              limitRunning()
                                ? 'Midiendo con ' + currentWorkers() + '…'
                                : 'Medir con 1, 2, 4, 8, 16 y 32 workers'
                            }}
                          </default-button>
                          @if (limitRuns().length && !limitRunning()) {
                            <default-button (pressed)="resetLimits()">Reiniciar</default-button>
                          }
                        </div>
                        @if (limitError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }
                        @if (limitRuns().length) {
                          <p class="e-sub">
                            Cuántos workers a la vez, y cuánto tardaron en terminar todos. En rojo,
                            más workers que núcleos:
                          </p>
                          <div class="e-lim">
                            @for (run of limitRuns(); track run.workers) {
                              <div
                                class="e-lim-row"
                                [attr.data-over]="run.workers > hardwareConcurrency()"
                              >
                                <span class="e-lim-k">{{ run.workers }}</span>
                                <div class="e-lim-bar">
                                  <div class="e-lim-fill" [style.width.%]="limitPct(run.ms)"></div>
                                </div>
                                <span class="e-lim-ms">{{ fmtNum(run.ms) }} ms</span>
                              </div>
                            }
                          </div>
                          @if (limitVerdict(); as v) {
                            <p class="pp-callout e-foot">
                              Con {{ v.workers }} workers a la vez se tardó
                              {{ fmtNum(v.times, 1) }} veces lo que tarda uno solo. Si hubiera manos
                              para todos, tardarían lo mismo que uno.
                            </p>
                          }
                        } @else {
                          <p class="e-hint">
                            Cada worker hace el mismo trabajo. Mientras haya núcleos libres, muchos
                            tardan lo mismo que uno; cuando no alcanzan, se turnan y el tiempo
                            crece.
                          </p>
                        }
                      }

                      @case ('worker-pool') {
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="poolRunning()"
                            (pressed)="runPool()"
                          >
                            {{
                              poolRunning()
                                ? 'Procesando… ' + poolProcessed() + '/' + poolTaskCount
                                : 'Procesar la cola'
                            }}
                          </default-button>
                          @if (poolTasks().length && !poolRunning()) {
                            <default-button (pressed)="resetPool()">Reiniciar</default-button>
                          }
                        </div>

                        @if (poolTasks().length) {
                          <div class="e-group">
                            <p class="e-lim-cpu">
                              La cola: {{ poolProcessed() }} / {{ poolTaskCount }} hechas
                            </p>
                            <div class="e-pool-queue">
                              @for (task of poolTasks(); track task.id) {
                                <span class="e-pool-task" [attr.data-state]="task.state">
                                  {{
                                    task.state === 'done'
                                      ? '✓'
                                      : task.state === 'error'
                                        ? '✗'
                                        : 'T' + task.id
                                  }}
                                </span>
                              }
                            </div>
                          </div>

                          <div class="e-group">
                            <p class="e-lim-cpu">El equipo: {{ poolSize() }} workers</p>
                            <div class="e-pool-slots">
                              @for (slot of poolSlots(); track slot.id) {
                                <div class="e-pool-slot" [attr.data-busy]="slot.busy">
                                  <span class="e-pool-slot-w">W{{ slot.id }}</span>
                                  <span class="e-pool-slot-task">{{
                                    slot.busy ? 'T' + slot.taskId : 'libre'
                                  }}</span>
                                  <span class="e-pool-slot-x">hizo {{ slot.processed }}</span>
                                </div>
                              }
                            </div>
                          </div>

                          <p class="pp-callout e-foot">
                            Con un equipo: {{ workersCreated() }} workers hacen las
                            {{ poolTaskCount }} tareas.
                          </p>
                          <p class="pp-callout e-foot e-danger">
                            Sin equipo serían {{ spawnedWithoutPool }} workers, uno por tarea, y
                            cada uno cuesta crearlo.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Hay 24 tareas y 4 workers. Tocá «Procesar la cola»: cuando un worker
                            termina una tarea, agarra la siguiente, hasta que no queda ninguna.
                          </p>
                        }
                      }

                      @case ('backpressure') {
                        @if (bpError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }
                        <div class="e-cmp">
                          <section class="e-col">
                            <h3>Todo junto</h3>
                            <p class="e-sub">las {{ bpTotal }} tareas de una vez</p>
                            <default-button
                              variant="solid"
                              [disabled]="bpMode() !== 'idle'"
                              (pressed)="runNaive()"
                            >
                              Mandar todo junto
                            </default-button>
                            @if (bpMode() === 'naive') {
                              <p class="pp-callout e-foot">
                                esperando respuesta: {{ bpPending() }}
                              </p>
                            } @else if (naivePeak(); as p) {
                              <div class="e-bp-bar" data-kind="naive">
                                <div class="e-bp-fill" [style.width.%]="bpPctOf(p)"></div>
                              </div>
                              <p class="pp-callout e-foot e-danger">
                                Llegó a haber {{ p }} esperando a la vez. La que más esperó tardó
                                {{ fmtNum(naiveMaxLatency() ?? 0) }} ms en volver.
                              </p>
                            } @else {
                              <p class="e-hint">
                                El worker hace de a una: las demás se amontonan en su fila.
                              </p>
                            }
                          </section>

                          <section class="e-col">
                            <h3>De a poco</h3>
                            <p class="e-sub">como mucho {{ bpWindow }} sin contestar</p>
                            <default-button
                              [disabled]="bpMode() !== 'idle'"
                              (pressed)="runBackpressure()"
                              >Mandar de a poco</default-button
                            >
                            @if (bpMode() === 'backpressure') {
                              <p class="pp-callout e-foot">
                                esperando respuesta: {{ bpPending() }}
                              </p>
                            } @else if (bpPeak(); as p) {
                              <div class="e-bp-bar" data-kind="bp">
                                <div class="e-bp-fill" [style.width.%]="bpPctOf(p)"></div>
                              </div>
                              <p class="pp-callout e-foot">
                                Llegó a haber {{ p }} esperando a la vez. La que más esperó tardó
                                {{ fmtNum(bpMaxLatency() ?? 0) }} ms en volver.
                              </p>
                            } @else {
                              <p class="e-hint">
                                Salen {{ bpWindow }} y, cuando vuelve una respuesta, sale la
                                próxima. La fila no crece.
                              </p>
                            }
                          </section>
                        </div>
                      }

                      @case ('shared-memory') {
                        @if (!smSupported()) {
                          <p class="pp-callout e-foot e-danger">
                            Demo simulada: para compartir memoria de verdad, el servidor tiene que
                            mandar las cabeceras COOP y COEP.
                          </p>
                        }
                        <div class="e-sm">
                          <div class="e-sm-side">
                            <span class="pp-tag pp-tag--peach e-sm-who">Main</span>
                            <span class="e-sub">lee →</span>
                          </div>
                          <div class="e-sm-cell">{{ smValue() }}</div>
                          <div class="e-sm-side e-sm-r">
                            <span class="pp-tag pp-tag--violet e-sm-who">Worker</span>
                            <span class="e-sub">← escribe</span>
                          </div>
                        </div>
                        <div class="e-meter">
                          <div class="e-bar">
                            <div class="e-bar-fill" [style.width.%]="smPct()"></div>
                          </div>
                          <p class="e-bar-label">
                            Mensajes entre los dos: 0. Es la misma memoria: el worker la escribe y
                            main la lee.
                          </p>
                        </div>
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="smRunning()"
                            (pressed)="startSm()"
                          >
                            {{
                              smRunning()
                                ? 'Contando… ' + smValue() + ' de ' + smTarget
                                : 'Arrancar'
                            }}
                          </default-button>
                          @if (smValue() && !smRunning()) {
                            <default-button (pressed)="resetSm()">Reiniciar</default-button>
                          }
                        </div>
                      }

                      @case ('degradation') {
                        <p class="e-lim-cpu">
                          ¿Este navegador tiene workers? {{ degSupported() ? 'Sí' : 'No' }}
                        </p>
                        <div class="e-send">
                          <default-button (pressed)="toggleFallback()">
                            {{
                              degForce()
                                ? '☑ hacer de cuenta que no hay'
                                : '☐ hacer de cuenta que no hay'
                            }}
                          </default-button>
                          <default-button
                            variant="solid"
                            [disabled]="degRunning()"
                            (pressed)="runDeg()"
                          >
                            {{ degRunning() ? 'Procesando…' : 'Procesar' }}
                          </default-button>
                          @if (degResult() && !degRunning()) {
                            <default-button (pressed)="resetDeg()">Reiniciar</default-button>
                          }
                        </div>
                        @if (degResult(); as r) {
                          @if (r.path === 'worker') {
                            <p class="pp-callout pp-callout--green e-foot e-ok">
                              <span class="e-ok-mark">✓</span> Corrió en un worker:
                              {{ fmtNum(r.value) }} primos en {{ fmtNum(r.ms) }} ms. La página no se
                              congeló.
                            </p>
                          } @else {
                            <p class="pp-callout e-foot e-danger">
                              <span class="e-bad-mark">⚠</span> Plan B, corrió en main:
                              {{ fmtNum(r.value) }} primos en {{ fmtNum(r.ms) }} ms. La página se
                              congeló, pero el resultado es el mismo.
                            </p>
                          }
                        } @else {
                          <p class="e-hint">
                            Tocá Procesar. Después marcá «hacer de cuenta que no hay» y repetí: el
                            resultado es idéntico, pero la página se congela mientras calcula.
                          </p>
                        }
                      }

                      @case ('clone-cost') {
                        @if (cloneError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }

                        <div class="e-cc-ctl">
                          <label class="e-cc-field">
                            <span
                              >Tamaño: {{ fmtNum(ccSize()) }}
                              {{ ccSize() === 1 ? 'registro' : 'registros' }}</span
                            >
                            <input
                              type="range"
                              min="500"
                              max="20000"
                              step="500"
                              [value]="ccSize()"
                              [disabled]="cloneRunning()"
                              (input)="ccSize.set(+$any($event.target).value)"
                              aria-label="Tamaño: cuántos registros se mandan"
                            />
                          </label>
                          <label class="e-cc-field">
                            <span
                              >Complejidad: {{ ccDepth() }}
                              {{ ccDepth() === 1 ? 'nivel' : 'niveles' }}</span
                            >
                            <input
                              type="range"
                              min="0"
                              max="8"
                              step="1"
                              [value]="ccDepth()"
                              [disabled]="cloneRunning()"
                              (input)="ccDepth.set(+$any($event.target).value)"
                              aria-label="Complejidad: cuántos objetos hay uno adentro del otro"
                            />
                          </label>
                        </div>

                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="cloneRunning()"
                            (pressed)="runCloneSweep()"
                          >
                            {{ cloneRunning() ? 'midiendo…' : 'Medir' }}
                          </default-button>
                          @if (cloneMeasurements().length && !cloneRunning()) {
                            <default-button (pressed)="resetClone()">Reiniciar</default-button>
                          }
                        </div>

                        <div class="e-cc-chart">
                          <wwp-clone-cost-chart [points]="chartPoints()" />
                        </div>

                        @if (cloneLast(); as last) {
                          <p class="pp-callout e-foot">
                            En la medición más grande, {{ fmtBytes(last.serializedBytes) }} de datos
                            con {{ cloneDepthRun() }}
                            {{ cloneDepthRun() === 1 ? 'nivel' : 'niveles' }} tardaron
                            {{ fmtMs(last.ms) }} ms en ir y volver.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Elegí cuántos datos y qué tan anidados, y tocá Medir: salen mensajes
                            cada vez más grandes y cada punto es lo que tardó uno en ir y volver.
                          </p>
                        }
                      }
                    }
                  </div>
                } @error (let reset = $reset) {
                  <!-- Sin $error a propósito: en 22.2, al descartar la vista rota se
                       ensucian los viewChild (ocWorker, ocMain) y eso tira un
                       NG0600 que pisa a $error. El error original llega primero al
                       ErrorHandler (consola); acá solo avisamos y ofrecemos reintentar. -->
                  <section class="pp-card e-crash" role="alert">
                    <h2>Esta demo se rompió al dibujarse</h2>
                    <p>
                      El error quedó contenido acá: el resto de la página sigue vivo. Es la misma
                      idea que el <code>onerror</code> de un worker, pero aplicada a la vista. El
                      detalle está en la consola.
                    </p>
                    <default-button variant="solid" (pressed)="retryDemo(reset)">
                      Reintentar la demo
                    </default-button>
                  </section>
                }

                @if (snippets().length) {
                  <section class="pp-card e-codes" aria-labelledby="e-code-title">
                    <div class="e-codes-head">
                      <h2 id="e-code-title" class="e-card-title">El código</h2>
                      <default-code-flavor />
                    </div>
                    <div class="e-snips">
                      @for (snip of snippets(); track $index) {
                        <div class="e-snip">
                          @if (snip.note) {
                            <p class="e-snip-note">{{ snip.note }}</p>
                          }
                          <default-code-block
                            [label]="snip.file"
                            [code]="snip.code"
                            [badge]="snip.same ? 'igual en Angular' : null"
                          />
                        </div>
                      }
                    </div>
                  </section>
                }
              </div>

              <div class="e-col-read">
                @if (content()?.summary || content()?.whatToWatch) {
                  <section class="pp-card e-intro">
                    <h2 class="e-card-title">De qué se trata</h2>
                    @if (content()?.summary; as summary) {
                      <p class="e-lead">{{ summary }}</p>
                    }
                    @if (content()?.whatToWatch; as ww) {
                      <p class="pp-callout e-watch">
                        <span class="pp-callout-icon" aria-hidden="true">
                          <svg class="e-ico" viewBox="0 0 16 16">
                            <path
                              d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"
                            />
                            <circle cx="8" cy="8" r="1.9" />
                          </svg>
                        </span>
                        <span>{{ ww }}</span>
                      </p>
                    }
                  </section>
                }

                @if (content()?.terms; as terms) {
                  <section class="pp-card e-terms">
                    <h2 class="e-card-title">Palabras de esta lección</h2>
                    <dl>
                      @for (t of terms; track t.term) {
                        <div>
                          <dt>{{ t.term }}</dt>
                          <dd>{{ t.meaning }}</dd>
                        </div>
                      }
                    </dl>
                  </section>
                }

                @if (content()?.takeaways; as tk) {
                  <section class="pp-card e-take">
                    <h2 class="e-card-title">{{ tk.title }}</h2>
                    <ul>
                      @for (item of tk.items; track $index) {
                        <li>{{ item }}</li>
                      }
                    </ul>
                    @if (tk.tip; as tip) {
                      <p class="pp-callout pp-callout--green e-tip">
                        <span class="pp-callout-icon" aria-hidden="true">
                          <svg class="e-ico" viewBox="0 0 16 16">
                            <path
                              d="M5.6 10.4a4.2 4.2 0 1 1 4.8 0c-.5.4-.7.9-.7 1.6H6.3c0-.7-.2-1.2-.7-1.6zM6.6 14.3h2.8"
                            />
                          </svg>
                        </span>
                        <span>{{ tip }}</span>
                      </p>
                    }
                  </section>
                }

                @if (content()?.note; as note) {
                  <details class="pp-card e-noteedu">
                    <summary class="e-card-title">Para saber más</summary>
                    <p>{{ note }}</p>
                  </details>
                }
              </div>
            </div>

            @if (level()) {
              <nav class="e-nav" aria-label="Seguir el curso">
                @if (previous(); as prev) {
                  <a class="pp-btn" [routerLink]="linkTo(prev.id)">
                    <span aria-hidden="true">←</span>
                    <span><b>Anterior:</b> {{ prev.title }}</span>
                  </a>
                }
                <a class="pp-btn pp-btn--pop e-nav-next" [routerLink]="linkTo(next()?.id)">
                  <span>
                    <b>{{ next() ? 'Siguiente:' : 'Es la última:' }}</b>
                    {{ next()?.title ?? 'volver al inicio' }}
                  </span>
                  <span aria-hidden="true">→</span>
                </a>
              </nav>
            }
          } @else {
            <p class="e-note">Este ejemplo todavía no expone un worker neutral.</p>
          }
        } @else {
          <p class="e-note">Ejemplo no encontrado.</p>
        }
      </div>
    </article>
  `,
  styleUrl: './default-example-layout.component.scss',
})
export class DefaultExampleLayoutComponent {
  /** Ejemplo a mostrar, por input. Si queda en `null`, el controller lo saca de la ruta. */
  readonly exampleId = input<string | null>(null);

  /** Toda la orquestación vive en el controller compartido (scoped a este componente). */
  protected readonly ctl = inject(ExampleLayoutController);

  // El componente sólo posee las refs al DOM del theme; la lógica la maneja el controller.
  private readonly ocWorkerCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocWorker');
  private readonly ocMainCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocMain');

  // ── Alias del estado y handlers del controller (el template los lee sin prefijo) ──
  protected readonly example = this.ctl.example;
  protected readonly content = this.ctl.content;
  protected readonly snippets = this.ctl.snippets;

  /** El nivel de la historia que corresponde a este ejemplo: de ahí sale el nombre que se muestra. */
  protected readonly level = computed(() => findLevel(this.example()?.id ?? ''));
  /** Where to go from here: the course does not end at the bottom of a lesson. */
  protected readonly next = computed(() => nextLevel(this.level()?.id ?? ''));
  protected readonly previous = computed(() => previousLesson(this.level()?.id ?? ''));
  private readonly themeId = inject(ThemeService).activeId;
  protected linkTo(levelId?: string): string[] {
    return ['/t', this.themeId(), ...(levelId ? ['example', levelId] : [])];
  }

  /** Where it is: "03. Optimizar / Lección 1 de 5" (empty if the example is not a level). */
  protected readonly where = computed(() => {
    const lv = this.level();
    return lv ? levelCrumb(lv) : '';
  });

  // message-exchange (03)
  protected readonly messages = this.ctl.messages;
  protected readonly pending = this.ctl.pending;
  protected readonly exchangeError = this.ctl.exchangeError;

  // offload (04)
  protected readonly workerResult = this.ctl.workerResult;
  protected readonly mainResult = this.ctl.mainResult;
  protected readonly liveMs = this.ctl.liveMs;
  protected readonly computePhase = this.ctl.computePhase;
  protected readonly computeError = this.ctl.computeError;

  // error-handling (05)
  protected readonly errorEvents = this.ctl.errorEvents;
  protected readonly errorBusy = this.ctl.errorBusy;

  // lifecycle (06)
  protected readonly lifeStatus = this.ctl.lifeStatus;
  protected readonly lifeStep = this.ctl.lifeStep;
  protected readonly lifeSteps = this.ctl.lifeSteps;
  protected readonly lifePct = this.ctl.lifePct;

  // transferable (07)
  protected readonly transferMb = this.ctl.transferMb;
  protected readonly transferResult = this.ctl.transferResult;
  protected readonly cloneResult = this.ctl.cloneResult;
  protected readonly transferBusy = this.ctl.transferBusy;
  protected readonly transferError = this.ctl.transferError;

  // shared-worker (08)
  protected readonly swInstanceId = this.ctl.swInstanceId;
  protected readonly swClients = this.ctl.swClients;
  protected readonly swCount = this.ctl.swCount;
  protected readonly swPanels = this.ctl.swPanels;
  protected readonly swSupported = this.ctl.swSupported;

  // worker-limits (09)
  protected readonly hardwareConcurrency = this.ctl.hardwareConcurrency;
  protected readonly limitRuns = this.ctl.limitRuns;
  protected readonly limitRunning = this.ctl.limitRunning;
  protected readonly currentWorkers = this.ctl.currentWorkers;
  protected readonly limitError = this.ctl.limitError;
  protected readonly limitVerdict = this.ctl.limitVerdict;

  // worker-pool (10)
  protected readonly poolTasks = this.ctl.poolTasks;
  protected readonly poolSlots = this.ctl.poolSlots;
  protected readonly poolRunning = this.ctl.poolRunning;
  protected readonly poolProcessed = this.ctl.poolProcessed;
  protected readonly poolSize = this.ctl.poolSize;
  protected readonly poolTaskCount = this.ctl.poolTaskCount;
  protected readonly workersCreated = this.ctl.workersCreated;
  protected readonly spawnedWithoutPool = this.ctl.spawnedWithoutPool;

  // backpressure (11)
  protected readonly bpMode = this.ctl.bpMode;
  protected readonly bpPending = this.ctl.bpPending;
  protected readonly naivePeak = this.ctl.naivePeak;
  protected readonly bpPeak = this.ctl.bpPeak;
  protected readonly naiveMaxLatency = this.ctl.naiveMaxLatency;
  protected readonly bpMaxLatency = this.ctl.bpMaxLatency;
  protected readonly bpTotal = this.ctl.bpTotal;
  protected readonly bpWindow = this.ctl.bpWindow;
  protected readonly bpError = this.ctl.bpError;

  // shared-memory (12)
  protected readonly smValue = this.ctl.smValue;
  protected readonly smRunning = this.ctl.smRunning;
  protected readonly smSupported = this.ctl.smSupported;
  protected readonly smTarget = this.ctl.smTarget;

  // degradation (13)
  protected readonly degSupported = this.ctl.degSupported;
  protected readonly degForce = this.ctl.degForce;
  protected readonly degResult = this.ctl.degResult;
  protected readonly degRunning = this.ctl.degRunning;

  // offscreen-canvas (14)
  protected readonly ocSupported = this.ctl.ocSupported;
  protected readonly ocRunning = this.ctl.ocRunning;
  protected readonly ocBlocked = this.ctl.ocBlocked;
  protected readonly ocWorkerFps = this.ctl.ocWorkerFps;
  protected readonly ocMainFps = this.ctl.ocMainFps;
  protected readonly ocWorkerFrames = this.ctl.ocWorkerFrames;
  protected readonly ocMainFrames = this.ctl.ocMainFrames;
  protected readonly ocSkipped = this.ctl.ocSkipped;

  // clone-cost (15)
  protected readonly ccSize = this.ctl.ccSize;
  protected readonly ccDepth = this.ctl.ccDepth;
  protected readonly cloneMeasurements = this.ctl.cloneMeasurements;
  protected readonly cloneRunning = this.ctl.cloneRunning;
  protected readonly cloneError = this.ctl.cloneError;
  protected readonly cloneDepthRun = this.ctl.cloneDepthRun;
  protected readonly chartPoints = this.ctl.chartPoints;
  protected readonly fmtBytes = this.ctl.fmtBytes;
  protected readonly fmtNum = this.ctl.fmtNum;
  protected readonly cloneLast = this.ctl.cloneLast;

  /** La demo volvió de un reintento: anima su entrada (la carga inicial no). */
  protected readonly demoBack = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    // Si se fija el ejemplo por input, el controller lo usa en vez de la ruta.
    effect(() => {
      const id = this.exampleId();
      if (id) {
        this.ctl.useExample(id);
      }
    });
  }

  /**
   * Reintenta la demo caída (`$reset` del @boundary) y devuelve el foco a la
   * demo remontada: sin esto, quien usa teclado queda en `<body>`. Se busca por
   * DOM y no por `viewChild` porque un query dentro del @boundary es justo lo
   * que dispara el NG0600 de 22.2.
   */
  protected retryDemo(reset: () => void): void {
    this.demoBack.set(true);
    reset();
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.e-demo')?.focus(), {
      injector: this.injector,
    });
  }

  // ── Handlers que dependen de las refs al DOM del theme ──
  ocStart(): void {
    const wc = this.ocWorkerCanvas()?.nativeElement;
    const mc = this.ocMainCanvas()?.nativeElement;
    if (wc && mc) {
      this.ctl.startOffscreen(wc, mc);
    }
  }

  ocBlock(): void {
    this.ctl.blockOffscreen();
  }

  // ── Resto de handlers: delegan al controller (el template los invoca sin prefijo) ──
  computeWorker(value: string): void {
    this.ctl.computeWorker(value);
  }

  computeMain(value: string): void {
    this.ctl.computeMain(value);
  }

  sendOk(): void {
    this.ctl.sendOk();
  }

  sendFail(): void {
    this.ctl.sendFail();
  }

  resetErrors(): void {
    this.ctl.resetErrors();
  }

  startLife(): void {
    this.ctl.startLife();
  }

  terminateLife(): void {
    this.ctl.terminateLife();
  }

  resetLife(): void {
    this.ctl.resetLife();
  }

  runTransfer(): void {
    this.ctl.runTransfer();
  }

  runClone(): void {
    this.ctl.runClone();
  }

  swInc(label: string): void {
    this.ctl.swInc(label);
  }

  swReset(label: string): void {
    this.ctl.swReset(label);
  }

  swAdd(): void {
    this.ctl.swAdd();
  }

  swClose(label: string): void {
    this.ctl.swClose(label);
  }

  runLimits(): void {
    this.ctl.runLimits();
  }

  resetLimits(): void {
    this.ctl.resetLimits();
  }

  limitPct(ms: number): number {
    return this.ctl.limitPct(ms);
  }

  runPool(): void {
    this.ctl.runPool();
  }

  resetPool(): void {
    this.ctl.resetPool();
  }

  runNaive(): void {
    this.ctl.runNaive();
  }

  runBackpressure(): void {
    this.ctl.runBackpressure();
  }

  bpPctOf(peak: number): number {
    return this.ctl.bpPctOf(peak);
  }

  startSm(): void {
    this.ctl.startSm();
  }

  resetSm(): void {
    this.ctl.resetSm();
  }

  smPct(): number {
    return this.ctl.smPct();
  }

  toggleFallback(): void {
    this.ctl.toggleFallback();
  }

  runDeg(): void {
    this.ctl.runDeg();
  }

  resetDeg(): void {
    this.ctl.resetDeg();
  }

  runCloneSweep(): void {
    this.ctl.runCloneSweep();
  }

  resetClone(): void {
    this.ctl.resetClone();
  }

  fmtMs(ms: number): string {
    return this.ctl.fmtMs(ms);
  }

  send(text: string): void {
    this.ctl.send(text);
  }

  resetExchange(): void {
    this.ctl.resetExchange();
  }
}
