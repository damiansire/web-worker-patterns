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
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { THREAD_VISUALIZER } from '../../../ui-contracts/thread-visualizer.contract';
import { CloneCostChartComponent } from '../../../ui-primitives/clone-cost-chart.component';
import { DefaultButton } from '../primitives/default-button.component';
import { DefaultCodeBlock } from '../primitives/default-code-block.component';
import { DefaultPulseMonitor } from '../primitives/default-pulse-monitor.component';
import { DEFAULT_PROVIDERS } from '../default.providers';
import { CHAPTERS, findLevel, LEVELS } from '../story/story.levels';

/**
 * Example-layout default: la versión clásica de un nivel (los que todavía no
 * tienen escena), como una lección del mismo curso. Una hoja con su encabezado
 * (dónde está el nivel, su nombre de historia, el título del ejemplo) y, si
 * entra, dos columnas: a la izquierda la demo interactiva con sus monitores
 * (queda a la vista mientras se lee); a la derecha la explicación, los puntos
 * clave y el código. Angosto: una sola columna, con la explicación antes de la
 * demo. Las piezas (tarjeta, botón, etiqueta, aviso) son las del kit `pp-*`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'default-example-layout',
  imports: [
    NgComponentOutlet,
    DefaultButton,
    DefaultCodeBlock,
    DefaultPulseMonitor,
    CloneCostChartComponent,
  ],
  providers: [DEFAULT_PROVIDERS, ExampleLayoutController],
  template: `
    <article class="e-ex">
      <div class="e-sheet">
        @if (example(); as ex) {
          <header class="e-head">
            @if (where(); as crumb) {
              <p class="e-crumb">{{ crumb }}</p>
            }
            <div class="e-title-row">
              <h1 class="e-title">{{ level()?.title ?? content()?.title ?? ex.id }}</h1>
              <ul class="e-tags" aria-label="Sobre este nivel">
                <li class="pp-tag pp-tag--sand">versión clásica</li>
                <li class="pp-tag">ejemplo {{ ex.order.toString().padStart(2, '0') }}</li>
              </ul>
            </div>
            <!-- El título del ejemplo queda de subtítulo cuando el h1 es el de la historia. -->
            @if (level() && content()?.title; as exampleTitle) {
              <p class="e-subtitle">{{ exampleTitle }}</p>
            }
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
                      @case ('thread-block') {
                        <div class="e-cmp">
                          <section class="e-col e-col--worker">
                            <h3>En un Worker</h3>
                            <p class="e-sub">el main queda libre · la UI sigue fluida</p>
                            <default-button
                              variant="solid"
                              [disabled]="phase() === 'worker'"
                              (pressed)="runWorker()"
                            >
                              Ejecutar en worker
                            </default-button>
                            @if (workerLanes(); as wl) {
                              <ng-container
                                *ngComponentOutlet="
                                  visualizer;
                                  inputs: { lanes: wl, elapsedMs: workerElapsedMs() }
                                "
                              />
                              <p class="pp-callout e-foot">
                                {{ workerTicks() }} ticks · la UI nunca se trabó
                              </p>
                            } @else {
                              <p class="e-hint">
                                Tocá para ver el worker emitir ticks mientras el main queda libre.
                              </p>
                            }
                          </section>

                          <section class="e-col e-col--main">
                            <h3>En el Main thread</h3>
                            <p class="e-sub">el main se bloquea · la UI se congela ~2,5s</p>
                            <default-button [disabled]="phase() === 'main'" (pressed)="runMain()"
                              >Bloquear main</default-button
                            >
                            @if (mainLanes(); as ml) {
                              <ng-container
                                *ngComponentOutlet="
                                  visualizer;
                                  inputs: { lanes: ml, elapsedMs: mainElapsedMs() }
                                "
                              />
                              <p class="pp-callout e-foot e-danger">
                                se congeló · {{ mainTicks() }} ticks que no se pintaron
                              </p>
                            } @else {
                              <p class="e-hint">
                                Tocá y la página se congela: el contador no actualiza, los clicks
                                mueren.
                              </p>
                            }
                          </section>
                        </div>
                      }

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
                                  <p class="e-msg-rt">ida y vuelta · {{ m.roundTripMs }} ms</p>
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
                        } @else {
                          <p class="e-hint">
                            Enviá un mensaje: viaja al worker (→) y vuelve la respuesta (←) con su
                            round-trip.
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
                            <div class="e-pat-name">Main thread</div>
                            <div
                              class="pp-tag e-pat-st"
                              [class.pp-tag--green]="computePhase() === 'idle'"
                              [class.pp-tag--violet]="computePhase() === 'worker'"
                              [class.pp-tag--red]="computePhase() === 'main'"
                              [attr.data-phase]="computePhase()"
                            >
                              @switch (computePhase()) {
                                @case ('worker') {
                                  libre · un ayudante calcula al lado
                                }
                                @case ('main') {
                                  CONGELADO · nada responde
                                }
                                @default {
                                  late tranquilo · la UI responde
                                }
                              }
                            </div>
                          </div>
                        </div>

                        <default-pulse-monitor />

                        <div class="e-nrow">
                          <label class="e-nlabel" for="e-n">Peso de la tarea · primos hasta</label>
                          <input
                            #n
                            id="e-n"
                            class="e-input-n"
                            type="number"
                            value="500000"
                            min="10000"
                            step="100000"
                          />
                          <span class="e-nhint">más grande = freeze más largo</span>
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
                            Que lo haga el main
                          </default-button>
                        </div>

                        @if (computePhase() === 'worker') {
                          <p class="pp-callout e-foot">
                            Calculando en otro hilo… {{ liveMs() }} ms · mirá: el pulso no se corta.
                          </p>
                        } @else if (workerResult(); as r) {
                          <p class="pp-callout pp-callout--green e-foot e-ok">
                            <span class="e-ok-mark">✓</span> {{ r.count }} primos en {{ r.ms }} ms ·
                            la UI nunca se trabó. Ahora probá «el main».
                          </p>
                        } @else if (mainResult(); as r) {
                          <p class="pp-callout e-foot e-danger">
                            <span class="e-bad-mark">✗</span> {{ r.count }} primos · la página se
                            congeló {{ r.ms }} ms. ¿Viste el hueco plano? Probá el worker.
                          </p>
                        } @else {
                          <p class="e-hint">
                            La misma tarea, dos caminos. Tocá uno y mirá el pulso del main.
                          </p>
                        }
                      }

                      @case ('offscreen-canvas') {
                        @if (!ocSupported()) {
                          <p class="pp-callout e-foot e-danger">
                            Backend simulado: este navegador no soporta OffscreenCanvas, así que los
                            dos relojes corren en el main.
                          </p>
                        }
                        <div class="e-oc-ctl">
                          <default-button
                            variant="solid"
                            [disabled]="ocRunning()"
                            (pressed)="ocStart()"
                            >Iniciar animación</default-button
                          >
                          <default-button
                            [disabled]="!ocRunning() || ocBlocked()"
                            (pressed)="ocBlock()"
                            >Bloquear main 2,5 s</default-button
                          >
                        </div>
                        <div class="e-cmp">
                          <section class="e-col e-col--worker">
                            <h3>En un Worker</h3>
                            <p class="e-sub">dibuja en otro hilo · sigue fluido</p>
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
                                  ? ocWorkerFps() + ' fps · frame ' + ocWorkerFrames()
                                  : 'Tocá Iniciar.'
                              }}
                            </p>
                          </section>
                          <section class="e-col e-col--main">
                            <h3>En el Main thread</h3>
                            <p class="e-sub">dibuja en el main · se congela al bloquear</p>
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
                                    : 'Reloj animado por el main thread'
                                "
                              ></canvas>
                            </div>
                            @if (ocBlocked()) {
                              <p class="pp-callout e-foot e-danger" aria-live="polite">
                                Main congelado: no pinta frames.
                              </p>
                            } @else if (ocSkipped()) {
                              <p class="pp-callout e-foot e-danger">
                                Saltó {{ ocSkipped() }} frames de golpe al volver.
                              </p>
                            } @else {
                              <p class="pp-callout e-foot">
                                {{
                                  ocRunning()
                                    ? ocMainFps() + ' fps · frame ' + ocMainFrames()
                                    : 'Tocá Iniciar.'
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
                                  <p class="e-evt-text">
                                    Parseado: {{ ev.keys }} claves de primer nivel.
                                  </p>
                                } @else {
                                  <p class="e-evt-text e-evt-err">{{ ev.message }}</p>
                                }
                              </div>
                            }
                          </div>
                          <p class="pp-callout e-foot">
                            La app sigue viva: el worker no se murió, podés seguir corriendo tareas.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Enviá un JSON válido (✓ devuelve sus claves) y después uno roto (✗ el
                            main lo captura con onerror). La página no se rompe.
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
                          <p class="e-bar-label">
                            paso {{ lifeStep() }} de {{ lifeSteps() || '…' }}
                          </p>
                        </div>

                        @switch (lifeStatus()) {
                          @case ('idle') {
                            <p class="e-hint">
                              Iniciá la tarea: el worker avanza por pasos. Cortala a mitad con
                              Terminar y mirá qué queda.
                            </p>
                          }
                          @case ('running') {
                            <p class="pp-callout e-foot">
                              El worker está vivo, emitiendo su progreso paso a paso.
                            </p>
                          }
                          @case ('terminated') {
                            <p class="pp-callout e-foot e-danger">
                              Terminado en el paso {{ lifeStep() }}/{{ lifeSteps() }}: el trabajo en
                              curso se descartó y el worker ya no existe. Para volver a correr,
                              Iniciar crea uno nuevo.
                            </p>
                          }
                          @case ('done') {
                            <p class="pp-callout e-foot">
                              Completado, {{ lifeSteps() }}/{{ lifeSteps() }}: el worker terminó su
                              trabajo y se cerró solo con self.close().
                            </p>
                          }
                        }
                      }

                      @case ('transferable') {
                        <p class="e-bar-label">Buffer de prueba: {{ transferMb }} MB</p>
                        @if (transferError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }

                        <div class="e-cmp">
                          <section class="e-col">
                            <h3>Transferir (zero-copy)</h3>
                            <p class="e-sub">cambia de dueño · no copia</p>
                            <default-button
                              variant="solid"
                              [disabled]="transferBusy()"
                              (pressed)="runTransfer()"
                            >
                              Transferir buffer
                            </default-button>
                            @if (transferResult(); as r) {
                              <p class="pp-callout e-foot">
                                <span class="e-ok-mark">✓</span> round-trip {{ r.ms }} ms · ida y
                                vuelta sin copiar un byte
                              </p>
                              <p class="pp-callout e-foot e-danger">
                                El buffer del main quedó detached (0 B): perdió la propiedad.
                              </p>
                            } @else {
                              <p class="e-hint">
                                Pasás el buffer en la transfer list: no se copia, pero el main
                                pierde la propiedad y queda en 0 bytes.
                              </p>
                            }
                          </section>

                          <section class="e-col">
                            <h3>Clonar (structured clone)</h3>
                            <p class="e-sub">copia byte por byte · el main lo conserva</p>
                            <default-button [disabled]="transferBusy()" (pressed)="runClone()"
                              >Clonar buffer</default-button
                            >
                            @if (cloneResult(); as r) {
                              <p class="pp-callout e-foot">
                                round-trip {{ r.ms }} ms · copió {{ r.mb }} MB a la ida y otra vez a
                                la vuelta
                              </p>
                              <p class="pp-callout e-foot">
                                El main conserva su copia intacta ({{ r.mb }} MB).
                              </p>
                            } @else {
                              <p class="e-hint">
                                Sin transfer list, postMessage copia el buffer entero. El main se
                                queda con el suyo, pero la copia cuesta.
                              </p>
                            }
                          </section>
                        </div>
                      }

                      @case ('shared-worker') {
                        <div class="e-sw-banner">
                          <span class="pp-tag pp-tag--violet e-sw-id"
                            >SharedWorker {{ swInstanceId() || '…' }}</span
                          >
                          <span class="pp-tag pp-tag--mint e-sw-clients"
                            >clientes conectados: {{ swClients() }}</span
                          >
                          @if (!swSupported()) {
                            <span class="pp-tag pp-tag--red e-sw-sim"
                              >backend simulado · el navegador no soporta SharedWorker</span
                            >
                          }
                        </div>
                        <div class="e-cmp">
                          @for (panel of swPanels(); track panel.label) {
                            <section class="e-col">
                              <h3>Conexión {{ panel.label }}</h3>
                              <p class="e-sub">puerto {{ panel.label }} · mismo worker</p>
                              <div class="e-sw-count">{{ swCount() }}</div>
                              <div class="e-send">
                                <default-button variant="solid" (pressed)="swInc(panel.label)"
                                  >+1</default-button
                                >
                                <default-button (pressed)="swReset(panel.label)"
                                  >Reset</default-button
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
                                        <span class="e-evt-in">{{ log.by }}</span> sumó →
                                        {{ log.count }}
                                      </p>
                                    </div>
                                  }
                                </div>
                              } @else {
                                <p class="e-hint">
                                  Sumá acá: el número salta en los dos paneles. Es el mismo
                                  contador, no dos copias.
                                </p>
                              }
                            </section>
                          }
                        </div>
                        <default-button (pressed)="swAdd()">Abrir otra conexión</default-button>
                      }

                      @case ('worker-limits') {
                        <p class="e-lim-cpu">Tu CPU: {{ hardwareConcurrency() }} núcleos lógicos</p>
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="limitRunning()"
                            (pressed)="runLimits()"
                          >
                            {{
                              limitRunning()
                                ? 'Corriendo ' + currentWorkers() + '× …'
                                : 'Correr la escala'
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
                          <div class="e-lim">
                            @for (run of limitRuns(); track run.workers) {
                              <div
                                class="e-lim-row"
                                [attr.data-over]="run.workers > hardwareConcurrency()"
                              >
                                <span class="e-lim-k">{{ run.workers }}×</span>
                                <div class="e-lim-bar">
                                  <div class="e-lim-fill" [style.width.%]="limitPct(run.ms)"></div>
                                </div>
                                <span class="e-lim-ms">{{ run.ms }} ms</span>
                              </div>
                            }
                          </div>
                          <p class="pp-callout e-foot">
                            Plano hasta {{ hardwareConcurrency() }} (tus núcleos); pasado eso el
                            tiempo trepa: más workers no ayudan.
                          </p>
                        } @else {
                          <p class="e-hint">
                            Corré 1, 2, 4, 8 y 16 workers a la vez con el mismo cómputo. El tiempo
                            se mantiene plano mientras entren en tus núcleos.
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
                            <p class="e-lim-cpu">El pool: {{ poolSize() }} workers, se reusan</p>
                            <div class="e-pool-slots">
                              @for (slot of poolSlots(); track slot.id) {
                                <div class="e-pool-slot" [attr.data-busy]="slot.busy">
                                  <span class="e-pool-slot-w">W{{ slot.id }}</span>
                                  <span class="e-pool-slot-task">{{
                                    slot.busy ? 'T' + slot.taskId : 'libre'
                                  }}</span>
                                  <span class="e-pool-slot-x">× {{ slot.processed }}</span>
                                </div>
                              }
                            </div>
                          </div>

                          <p class="pp-callout e-foot">
                            Con pool: {{ workersCreated() }} workers creados, reusados
                            {{ poolTaskCount }} veces.
                          </p>
                          <p class="pp-callout e-foot e-danger">
                            Sin pool: {{ spawnedWithoutPool }} workers, uno por tarea. El ejemplo 09
                            mostró por qué eso no escala.
                          </p>
                        } @else {
                          <p class="e-hint">
                            24 tareas, 4 workers. Tocá Procesar: los 4 se reusan para drenar la cola
                            entera (× cuenta cuántas despachó cada uno). No se crea un worker por
                            tarea.
                          </p>
                        }
                      }

                      @case ('backpressure') {
                        @if (bpError(); as err) {
                          <p class="pp-callout e-foot e-danger" role="alert">⚠ {{ err }}</p>
                        }
                        <div class="e-cmp">
                          <section class="e-col">
                            <h3>Sin backpressure</h3>
                            <p class="e-sub">disparás las {{ bpTotal }} de una</p>
                            <default-button
                              variant="solid"
                              [disabled]="bpMode() !== 'idle'"
                              (pressed)="runNaive()"
                            >
                              Disparar todo
                            </default-button>
                            @if (bpMode() === 'naive') {
                              <p class="pp-callout e-foot">en cola: {{ bpPending() }}…</p>
                            } @else if (naivePeak(); as p) {
                              <div class="e-bp-bar" data-kind="naive">
                                <div class="e-bp-fill" [style.width.%]="bpPctOf(p)"></div>
                              </div>
                              <p class="pp-callout e-foot e-danger">
                                Pico en vuelo: {{ p }}. La última tardó {{ naiveMaxLatency() }}ms en
                                volver.
                              </p>
                            } @else {
                              <p class="e-hint">
                                El worker procesa de a uno; el resto se encola sin techo.
                              </p>
                            }
                          </section>

                          <section class="e-col">
                            <h3>Con backpressure</h3>
                            <p class="e-sub">ventana de {{ bpWindow }} · esperás el ack</p>
                            <default-button
                              [disabled]="bpMode() !== 'idle'"
                              (pressed)="runBackpressure()"
                              >Con control de flujo</default-button
                            >
                            @if (bpMode() === 'backpressure') {
                              <p class="pp-callout e-foot">en cola: {{ bpPending() }}…</p>
                            } @else if (bpPeak(); as p) {
                              <div class="e-bp-bar" data-kind="bp">
                                <div class="e-bp-fill" [style.width.%]="bpPctOf(p)"></div>
                              </div>
                              <p class="pp-callout e-foot">
                                Pico en vuelo: {{ p }}. La última tardó {{ bpMaxLatency() }}ms en
                                volver.
                              </p>
                            } @else {
                              <p class="e-hint">
                                Mandás {{ bpWindow }}, esperás el ack, mandás la próxima: la cola
                                queda acotada.
                              </p>
                            }
                          </section>
                        </div>
                      }

                      @case ('shared-memory') {
                        @if (!smSupported()) {
                          <p class="pp-callout e-foot e-danger">
                            Backend simulado · SharedArrayBuffer necesita cabeceras COOP/COEP.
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
                            0 mensajes intercambiados: es la misma memoria, escrita por el worker y
                            leída por el main.
                          </p>
                        </div>
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="smRunning()"
                            (pressed)="startSm()"
                          >
                            {{
                              smRunning() ? 'Contando… ' + smValue() + '/' + smTarget : 'Arrancar'
                            }}
                          </default-button>
                          @if (smValue() && !smRunning()) {
                            <default-button (pressed)="resetSm()">Reiniciar</default-button>
                          }
                        </div>
                      }

                      @case ('degradation') {
                        <p class="e-lim-cpu">
                          typeof Worker → {{ degSupported() ? 'disponible ✓' : 'no disponible' }}
                        </p>
                        <div class="e-send">
                          <default-button (pressed)="toggleFallback()">
                            {{ degForce() ? '☑ simulando sin Worker' : '☐ simular sin Worker' }}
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
                              {{ r.value }} primos · {{ r.ms }} ms · la UI no se trabó.
                            </p>
                          } @else {
                            <p class="pp-callout e-foot e-danger">
                              <span class="e-bad-mark">⚠</span> Fallback: corrió en el main:
                              {{ r.value }} primos · {{ r.ms }} ms · la UI se congeló, pero el
                              resultado es el mismo.
                            </p>
                          }
                        } @else {
                          <p class="e-hint">
                            Mismo código, dos caminos según el feature-detect. Tildá el fallback y
                            volvé a procesar: el resultado es idéntico, sólo cambia si la UI se
                            traba.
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
                              >Tamaño: {{ ccSize() }}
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
                              aria-label="Tamaño del payload en registros"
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
                              aria-label="Complejidad: niveles de anidación"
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
                            {{ cloneMeasurements().length }} mediciones · el payload de
                            {{ fmtBytes(last.serializedBytes) }} tardó {{ fmtMs(last.ms) }} ms en ir
                            y volver (profundidad {{ cloneDepthRun() }})
                          </p>
                        } @else {
                          <p class="e-hint">
                            Movés los sliders y tocás Medir: mandamos payloads cada vez más grandes
                            al worker y cronometramos el ida y vuelta real. Cada punto es una
                            medición tuya, no un número inventado.
                          </p>
                        }
                      }

                      @case ('compositor-jank') {
                        <div class="e-send">
                          <default-button
                            variant="solid"
                            [disabled]="compMode() !== 'idle'"
                            (pressed)="blockMainComp()"
                          >
                            Bloquear el main
                          </default-button>
                          <default-button
                            [disabled]="compMode() !== 'idle'"
                            (pressed)="blockWorkerComp()"
                          >
                            Bloquear en un worker
                          </default-button>
                        </div>
                        <div class="e-comp">
                          <div class="e-comp-cell">
                            <span class="e-comp-tag">CSS transform · compositor</span>
                            <div class="e-comp-box e-comp-css"></div>
                            <span class="e-comp-sub">sigue girando aunque el main se trabe</span>
                          </div>
                          <div class="e-comp-cell">
                            <span class="e-comp-tag">JS · main thread</span>
                            <div class="e-comp-box e-comp-js" #compJs></div>
                            <span class="e-comp-sub">se congela cuando el main se bloquea</span>
                          </div>
                          <div class="e-comp-cell">
                            <span class="e-comp-tag">FPS del main</span>
                            <div class="e-comp-fps" [attr.data-low]="mainFps() < 30">
                              {{ mainFps() }}
                            </div>
                            <span class="e-comp-sub">~60 libre · ~0 bloqueado</span>
                          </div>
                        </div>
                        <div aria-live="polite">
                          @switch (compMode()) {
                            @case ('main') {
                              <p class="pp-callout e-foot e-danger">
                                Bloqueando el main: la caja JS y los FPS están congelados; la CSS
                                no.
                              </p>
                            }
                            @case ('worker') {
                              <p class="pp-callout e-foot">
                                El mismo cómputo corre en un worker: el main sigue libre, todo
                                fluido.
                              </p>
                            }
                            @default {
                              <p class="e-hint">
                                Tocá «Bloquear el main»: se congela todo menos la caja CSS (la mueve
                                el compositor, otro hilo). Después probá en un worker: nada se
                                congela.
                              </p>
                            }
                          }
                        </div>
                      }
                    }
                  </div>
                } @error (let reset = $reset) {
                  <!-- Sin $error a propósito: en 22.2, al descartar la vista rota se
                       ensucian los viewChild (compJs, ocWorker, ocMain) y eso tira un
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

                @if (content()?.takeaways; as tk) {
                  <section class="pp-card e-take">
                    <h2 class="e-card-title">{{ tk.title }}</h2>
                    <ul>
                      @for (item of tk.items; track item) {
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
                  <aside class="pp-card e-noteedu">
                    <h2 class="e-card-title">Para saber más</h2>
                    <p>{{ note }}</p>
                  </aside>
                }

                @if (snippets().length) {
                  <section class="pp-card e-codes">
                    <h2 class="e-card-title e-code-title">El código</h2>
                    <div class="e-code">
                      @for (snip of snippets(); track snip.label) {
                        <default-code-block [label]="snip.label" [code]="snip.code" />
                      }
                    </div>
                  </section>
                }
              </div>
            </div>
          } @else {
            <p class="e-note">Este ejemplo todavía no expone un worker neutral.</p>
          }
        } @else {
          <p class="e-note">Ejemplo no encontrado.</p>
        }
      </div>
    </article>
  `,
  styles: [
    `
      /*
       * Solo maquetación y las piezas propias de cada demo: tarjeta, botón,
       * etiqueta y aviso son las clases globales del kit (styles/_theme.scss).
       * Donde una regla de acá retoca una pieza del kit, va con las dos clases
       * (.pp-callout.e-foot) para ganarle sin depender del orden de carga.
       */
      :host {
        display: block;
      }
      .e-ex {
        max-width: 1180px;
        margin: 0 auto;
        /* Las columnas dependen del ancho de la hoja, no del de la ventana:
           la barra de niveles del shell puede estar abierta o cerrada. */
        container: e-ex / inline-size;
        /* El durazno de main, aclarado para fondo de panel. */
        --e-main-tile: color-mix(in srgb, var(--pp-peach) 40%, var(--pp-well));
        --e-main-line: color-mix(in srgb, var(--pp-peach-2) 50%, var(--pp-line));
        --e-red-line: color-mix(in srgb, var(--thread-blocked) 45%, var(--pp-red));
      }

      /* ─── La hoja y su encabezado ─── */
      .e-sheet {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
        padding: 14px 16px 16px;
        border: 1px solid var(--pp-line);
        border-radius: 14px;
        background: var(--pp-sheet);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.8),
          0 1px 0 rgba(80, 60, 35, 0.05),
          0 18px 40px -30px rgba(80, 60, 35, 0.45);
      }
      .e-crumb {
        color: var(--ink-muted);
        font-size: 12px;
      }
      .e-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 16px;
      }
      .e-title {
        font-size: clamp(22px, 2.3vw, 30px);
        font-weight: 800;
        line-height: 1.15;
        letter-spacing: -0.015em;
        overflow-wrap: anywhere;
      }
      .e-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        list-style: none;
      }
      .e-subtitle {
        margin-top: 2px;
        color: var(--ink-muted);
        font-size: 13px;
      }
      .e-note {
        color: var(--ink-muted);
        font-size: 13px;
      }

      /* ─── Columnas. Angosto: una sola, con la explicación antes de la demo ─── */
      .e-cols {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .e-col-demo,
      .e-col-read {
        display: contents;
      }
      .e-intro {
        order: 1;
      }
      .e-demo,
      .e-crash {
        order: 2;
      }
      .e-take {
        order: 3;
      }
      .e-noteedu {
        order: 4;
      }
      .e-codes {
        order: 5;
      }
      @container e-ex (min-width: 800px) {
        .e-cols {
          display: grid;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr);
          align-items: start;
          gap: 14px;
        }
        .e-col-demo,
        .e-col-read {
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
        }
        /* La demo acompaña la lectura: queda fija mientras pasa la otra columna. */
        .e-col-demo {
          position: sticky;
          top: 10px;
        }
        /* Si no entra en la ventana (56px de barra + márgenes), se recorre por dentro. */
        .e-demo {
          max-height: calc(100dvh - 82px);
          overflow-y: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--pp-line-strong) transparent;
        }
      }
      /* Muy angosto: sin el marco de la hoja, las tarjetas van directo sobre el papel. */
      @container e-ex (max-width: 620px) {
        .e-sheet {
          padding: 6px 0 0;
          border: 0;
          border-radius: 0;
          background: none;
          box-shadow: none;
        }
        .e-head {
          padding: 0 4px;
        }
      }

      /* ─── Tarjetas ─── */
      .e-demo,
      .e-intro,
      .e-take,
      .e-noteedu,
      .e-codes {
        display: grid;
        /* minmax(0, 1fr): sin esto el track es auto y crece al ancho de la línea más larga. */
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: 10px;
        min-width: 0;
        padding: 14px 16px 16px;
      }
      .e-demo {
        gap: 12px;
        /* Las piezas de la demo se acomodan al ancho de su tarjeta. */
        container: e-demo / inline-size;
      }
      .pp-card.e-intro,
      .pp-card.e-noteedu {
        background: var(--pp-card-2);
      }
      .e-card-title {
        font-size: 14px;
        font-weight: 800;
        line-height: 1.3;
      }
      .e-lead {
        font-size: 13.5px;
        line-height: 1.6;
      }
      .e-ico {
        width: 15px;
        height: 15px;
        fill: none;
        stroke: var(--ink);
        stroke-width: 1.4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .e-take ul {
        display: grid;
        gap: 8px;
        list-style: none;
      }
      .e-take li {
        position: relative;
        padding-left: 20px;
        font-size: 13px;
        line-height: 1.5;
      }
      .e-take li::before {
        content: '';
        position: absolute;
        left: 2px;
        top: 0.45em;
        width: 8px;
        height: 8px;
        border: 1.4px solid var(--ink);
        border-radius: 2.5px;
        background: var(--pp-green-2);
      }
      .e-noteedu p {
        color: var(--pp-ink-2);
        font-size: 12.5px;
        line-height: 1.6;
      }
      .e-code {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
      }

      /* ─── Piezas que comparten las demos ─── */
      /* Dos paneles lado a lado (worker contra main, una forma contra la otra). */
      .e-cmp {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      .e-col {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: 9px;
        padding: 12px;
        border: 1px solid var(--pp-line);
        border-radius: 10px;
        background: var(--pp-well);
      }
      .e-col--worker {
        border-color: var(--pp-violet-line);
        background: var(--pp-violet-tile);
      }
      .e-col--main {
        border-color: var(--e-main-line);
        background: var(--e-main-tile);
      }
      .e-col h3 {
        font-size: 14px;
        font-weight: 800;
        line-height: 1.25;
      }
      .e-sub {
        color: var(--ink-muted);
        font-size: 12px;
        line-height: 1.4;
      }
      .e-col > default-button,
      .e-demo > default-button {
        justify-self: start;
      }
      .e-send,
      .e-oc-ctl,
      .e-two {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }
      .e-two default-button {
        flex: 1 1 190px;
      }
      .e-group,
      .e-meter {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
      }
      /* Qué hacer, antes de tocar nada. */
      .e-hint {
        padding: 8px 10px;
        border: 1px dashed var(--pp-line-strong);
        border-radius: 8px;
        color: var(--ink-muted);
        font-size: 12.5px;
        line-height: 1.5;
      }
      /* La caja de resultado: neutra, verde si anduvo, roja si se trabó o falló. */
      .pp-callout.e-foot {
        border-color: var(--pp-line-strong);
        background: var(--pp-well);
        color: var(--pp-ink-2);
        overflow-wrap: anywhere;
      }
      .pp-callout.e-foot.e-ok {
        border-color: var(--pp-green-line);
        background: var(--pp-green-tile);
        color: var(--ink);
      }
      .pp-callout.e-foot.e-danger {
        border-color: var(--e-red-line);
        background: var(--pp-red);
        color: var(--pp-red-ink);
        font-weight: 600;
      }
      .e-ok-mark,
      .e-bad-mark,
      .e-evt-mark {
        flex: none;
        display: inline-grid;
        place-items: center;
        width: 17px;
        height: 17px;
        margin-top: 1px;
        border: 1px solid var(--ink);
        border-radius: 5px;
        background: var(--pp-green-2);
        box-shadow: 1px 1.5px 0 var(--ink);
        color: var(--ink);
        font-size: 10.5px;
        font-weight: 800;
        line-height: 1;
      }
      .e-bad-mark,
      .e-evt[data-status='error'] .e-evt-mark {
        border-color: var(--pp-red-ink);
        background: var(--pp-well);
        box-shadow: 1px 1.5px 0 var(--pp-red-ink);
        color: var(--pp-red-ink);
      }
      .e-input,
      .e-input-n {
        min-height: 34px;
        padding: 5px 12px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 8px;
        background: var(--pp-well);
        color: var(--ink);
        font: 500 13px/1.25 var(--font-body);
      }
      .e-input {
        flex: 1 1 180px;
        min-width: 0;
      }
      .e-input-n {
        width: 128px;
      }
      /* Barras: de progreso, de pico, de tiempo. Relleno plano con su borde de tinta. */
      .e-bar,
      .e-bp-bar,
      .e-lim-bar {
        height: 14px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 7px;
        background: var(--pp-well);
        overflow: hidden;
      }
      .e-bar-fill,
      .e-bp-fill,
      .e-lim-fill {
        height: 100%;
        background: var(--pp-violet-2);
        box-shadow: 1px 0 0 var(--pp-ink-2);
        transition: width 0.25s ease-out;
      }
      .e-bar-fill {
        width: 0;
      }
      .e-bar[data-status='done'] .e-bar-fill,
      .e-bp-bar[data-kind='bp'] .e-bp-fill {
        background: var(--pp-green-2);
      }
      .e-bar[data-status='terminated'] .e-bar-fill,
      .e-bp-bar[data-kind='naive'] .e-bp-fill,
      .e-lim-row[data-over='true'] .e-lim-fill {
        background: var(--thread-blocked);
      }
      .e-bar-label {
        color: var(--ink-muted);
        font-size: 12px;
        line-height: 1.5;
      }
      /* Rótulo de un dato de la demo ("Tu CPU: 8 núcleos", "La cola: 3 / 24"). */
      .e-lim-cpu {
        color: var(--pp-ink-2);
        font-size: 12.5px;
        font-weight: 700;
      }

      /* ─── offload (ej. 04): main, su pulso y el peso de la tarea ─── */
      .e-pat {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .e-pat-face {
        flex: none;
        width: 40px;
        height: 40px;
        overflow: visible;
      }
      .e-pat-face circle {
        fill: var(--pp-peach-2);
        stroke: var(--ink);
        stroke-width: 1.8;
        /* La sombra dura de las piezas, sin desenfoque. */
        filter: drop-shadow(1.5px 2px 0 var(--ink));
      }
      .e-pat-face[data-phase='main'] circle {
        fill: var(--pp-red);
      }
      .e-pat-face path {
        fill: none;
        stroke: var(--ink);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .e-pat-id {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 4px 10px;
        min-width: 0;
      }
      .e-pat-name {
        font-size: 14px;
        font-weight: 800;
      }
      .pp-tag.e-pat-st {
        padding-block: 2px;
        white-space: normal;
      }
      .e-nrow {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
      }
      .e-nlabel {
        font-size: 13px;
        font-weight: 700;
      }
      .e-nhint {
        color: var(--ink-muted);
        font-size: 12px;
      }

      /* ─── message-exchange (ej. 03): la conversación; durazno main, violeta el worker ─── */
      .e-dialogue {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .e-msg {
        max-width: 84%;
        padding: 7px 12px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 10px;
        box-shadow: var(--pp-flat);
        animation: wwp-seg-in 0.18s ease-out;
      }
      .e-msg[data-dir='out'] {
        align-self: flex-start;
        background: var(--pp-peach);
      }
      .e-msg[data-dir='in'] {
        align-self: flex-end;
        background: var(--pp-violet);
      }
      .e-msg-wait {
        border-style: dashed;
        box-shadow: none;
      }
      .e-msg-line {
        font-size: 13px;
        line-height: 1.45;
        overflow-wrap: anywhere;
      }
      .e-msg-who {
        margin-right: 8px;
        font-weight: 800;
      }
      .e-msg-meta,
      .e-msg-rt {
        color: var(--pp-ink-2);
      }
      .e-msg-rt {
        margin-top: 2px;
        font-size: 11.5px;
      }

      /* ─── error-handling (ej. 05): bitácora de corridas ─── */
      .e-evt {
        padding: 8px 12px;
        border: 1px solid var(--pp-green-line);
        border-radius: 10px;
        background: var(--pp-green-tile);
        animation: wwp-seg-in 0.18s ease-out;
      }
      .e-evt[data-status='error'] {
        border-color: var(--e-red-line);
        background: var(--pp-red);
      }
      .e-evt-line {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 13px;
        line-height: 1.5;
      }
      .e-evt-in {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        color: var(--pp-ink-2);
        word-break: break-all;
      }
      .e-evt-text {
        margin-top: 4px;
        color: var(--pp-ink-2);
        font-size: 12.5px;
      }
      .e-evt-err {
        color: var(--pp-red-ink);
        font-weight: 600;
        word-break: break-word;
      }

      /* ─── shared-memory (ej. 12): main · celda · worker ─── */
      .e-sm {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 14px;
        padding: 4px 0 6px;
      }
      .e-sm-side {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 5px;
      }
      .e-sm-r {
        align-items: flex-end;
      }
      .e-sm-cell {
        min-width: 116px;
        padding: 10px 18px;
        border: 1.5px solid var(--ink);
        border-radius: 12px;
        background: var(--pp-well);
        box-shadow: var(--pp-pop);
        font-size: 56px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        text-align: center;
      }

      /* ─── worker-pool (ej. 10): cola + slots ─── */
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

      /* ─── worker-limits (ej. 09): filas de tiempo ─── */
      .e-lim {
        display: grid;
        gap: 7px;
      }
      .e-lim-row {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 12px;
      }
      .e-lim-k {
        width: 30px;
        text-align: right;
        font-weight: 700;
      }
      .e-lim-bar {
        flex: 1;
      }
      .e-lim-ms {
        width: 62px;
        color: var(--ink-muted);
      }

      /* ─── shared-worker (ej. 08): quién es el worker + contador ─── */
      .e-sw-banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      .pp-tag.e-sw-sim {
        padding-block: 2px;
        white-space: normal;
      }
      .e-sw-count {
        font-size: 52px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }

      /* ─── offscreen-canvas (ej. 14): los dos relojes ─── */
      /* El borde va por fuera, como sombra sin desenfoque: el canvas que dibuja
         el worker se compone aparte y a medio píxel tapaba un borde común. */
      .e-oc-frame {
        margin: 1.5px;
        border-radius: 10px;
        background: var(--pp-well);
        box-shadow: 0 0 0 1.5px var(--ink);
        line-height: 0;
        overflow: hidden;
      }
      .e-oc-canvas {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: 1 / 1;
      }
      .e-oc-dead {
        box-shadow: 0 0 0 1.5px var(--thread-blocked);
        opacity: 0.55;
        filter: grayscale(0.7);
      }

      /* ─── clone-cost (ej. 15): sliders + gráfica de costo ─── */
      .e-cc-ctl {
        display: flex;
        flex-wrap: wrap;
        gap: 12px 20px;
      }
      .e-cc-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 190px;
        color: var(--pp-ink-2);
        font-size: 12.5px;
        font-weight: 600;
      }
      .e-cc-field input[type='range'] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 20px;
        background: transparent;
        cursor: pointer;
      }
      .e-cc-field input[type='range']:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .e-cc-field input[type='range']::-webkit-slider-runnable-track {
        height: 8px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 5px;
        background: var(--pp-well);
      }
      .e-cc-field input[type='range']::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 16px;
        height: 16px;
        margin-top: -5px;
        border: 1.5px solid var(--ink);
        border-radius: 50%;
        background: var(--pp-green-2);
        box-shadow: 1px 1.5px 0 var(--ink);
      }
      .e-cc-field input[type='range']::-moz-range-track {
        height: 8px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 5px;
        background: var(--pp-well);
      }
      .e-cc-field input[type='range']::-moz-range-thumb {
        width: 16px;
        height: 16px;
        border: 1.5px solid var(--ink);
        border-radius: 50%;
        background: var(--pp-green-2);
        box-shadow: 1px 1.5px 0 var(--ink);
      }
      .e-cc-chart {
        padding: 12px;
        border: 1px solid var(--pp-ink-2);
        border-radius: 10px;
        background: var(--pp-well);
        box-shadow: var(--pp-flat);
      }

      /* ─── compositor-jank (ej. 16): caja CSS (compositor) vs caja JS (main) + FPS ─── */
      .e-comp {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }
      .e-comp-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 14px 8px;
        border: 1px solid var(--pp-line);
        border-radius: 10px;
        background: var(--pp-well);
        text-align: center;
      }
      .e-comp-tag {
        font-size: 12px;
        font-weight: 700;
      }
      .e-comp-sub {
        color: var(--ink-muted);
        font-size: 11.5px;
        line-height: 1.4;
      }
      .e-comp-box {
        width: 48px;
        height: 48px;
        border: 1.5px solid var(--ink);
        border-radius: 10px;
        background: var(--pp-green-2);
      }
      .e-comp-js {
        background: var(--pp-peach-2);
      }
      .e-comp-css {
        animation: e-comp-spin 2s linear infinite;
      }
      .e-comp-fps {
        font-size: 44px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        line-height: 1;
      }
      .e-comp-fps[data-low='true'] {
        color: var(--thread-blocked);
      }
      @keyframes e-comp-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .e-comp-css {
          animation: none;
        }
      }

      /* Tarjeta de demo angosta (celular, o media hoja): los paneles se apilan. */
      @container e-demo (max-width: 420px) {
        .e-cmp,
        .e-comp {
          grid-template-columns: minmax(0, 1fr);
        }
        .e-sm {
          gap: 10px;
        }
        .e-sm-cell {
          min-width: 96px;
          padding: 10px 12px;
          font-size: 44px;
        }
        .e-pool-slot {
          padding: 7px 8px;
        }
      }

      /* ─── La demo: foco, entrada y el aviso de que se rompió ─── */
      .e-demo:focus {
        outline: none;
      }
      /* Entrada suave del fallback y de la demo al reintentar (no en la carga inicial). */
      .e-crash,
      .e-demo--back {
        animation: e-fade-in 200ms ease-out;
      }
      @keyframes e-fade-in {
        from {
          opacity: 0;
          transform: translateY(4px);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .e-crash,
        .e-demo--back {
          animation: none;
        }
      }
      .pp-card.e-crash {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        padding: 14px 16px 16px;
        border-color: var(--e-red-line);
        background: var(--pp-red);
      }
      .e-crash h2 {
        color: var(--pp-red-ink);
        font-size: 15px;
        font-weight: 800;
        line-height: 1.3;
      }
      .e-crash p {
        max-width: 62ch;
        font-size: 13px;
        line-height: 1.6;
      }
      .e-crash code {
        font-family: var(--font-mono);
        font-weight: 700;
      }
    `,
  ],
})
export class DefaultExampleLayoutComponent {
  /** Ejemplo a mostrar, por input. Si queda en `null`, el controller lo saca de la ruta. */
  readonly exampleId = input<string | null>(null);

  /** Toda la orquestación vive en el controller compartido (scoped a este componente). */
  protected readonly ctl = inject(ExampleLayoutController);

  /** ThreadVisualizer del theme activo, resuelto por DI (§5). */
  protected readonly visualizer = inject(THREAD_VISUALIZER);

  // El componente sólo posee las refs al DOM del theme; la lógica la maneja el controller.
  private readonly compJsBox = viewChild<ElementRef<HTMLElement>>('compJs');
  private readonly ocWorkerCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocWorker');
  private readonly ocMainCanvas = viewChild<ElementRef<HTMLCanvasElement>>('ocMain');

  // ── Alias del estado y handlers del controller (el template los lee sin prefijo) ──
  protected readonly example = this.ctl.example;
  protected readonly content = this.ctl.content;
  protected readonly snippets = this.ctl.snippets;

  /** El nivel de la historia que corresponde a este ejemplo: de ahí sale el nombre que se muestra. */
  protected readonly level = computed(() => findLevel(this.example()?.id ?? ''));
  /** Dónde está el nivel: "03. Optimizar / Nivel 1 / 5" (vacío si el ejemplo no es un nivel). */
  protected readonly where = computed(() => {
    const lv = this.level();
    const ch = CHAPTERS.find((c) => c.key === lv?.chapter);
    if (!lv || !ch) return '';
    const mates = LEVELS.filter((l) => l.chapter === lv.chapter);
    const chapter = `${String(ch.n).padStart(2, '0')}. ${ch.title}`;
    return `${chapter} / Nivel ${mates.indexOf(lv) + 1} / ${mates.length}`;
  });

  // thread-block (01)
  protected readonly workerLanes = this.ctl.workerLanes;
  protected readonly mainLanes = this.ctl.mainLanes;
  protected readonly workerTicks = this.ctl.workerTicks;
  protected readonly mainTicks = this.ctl.mainTicks;
  protected readonly workerElapsedMs = this.ctl.workerElapsedMs;
  protected readonly mainElapsedMs = this.ctl.mainElapsedMs;
  protected readonly phase = this.ctl.phase;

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
  protected readonly cloneLast = this.ctl.cloneLast;

  // compositor-jank (16)
  protected readonly mainFps = this.ctl.mainFps;
  protected readonly compMode = this.ctl.compMode;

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

    // Registra la caja JS del compositor cuando el @case la renderiza.
    effect(() => {
      if (this.example()?.demo === 'compositor-jank') {
        this.ctl.setCompositorJsBox(this.compJsBox()?.nativeElement);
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
  runWorker(): void {
    this.ctl.runWorker();
  }

  runMain(): void {
    this.ctl.runMain();
  }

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

  blockMainComp(): void {
    this.ctl.blockMainComp();
  }

  blockWorkerComp(): void {
    this.ctl.blockWorkerComp();
  }

  send(text: string): void {
    this.ctl.send(text);
  }

  resetExchange(): void {
    this.ctl.resetExchange();
  }
}
