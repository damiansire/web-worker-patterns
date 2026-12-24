/**
 * Contenido educativo neutral de un ejemplo (ARQUITECTURA §3.3). Vive en i18n
 * (Transloco, ES/EN/PT) y cada theme lo renderiza a su manera. No conoce themes.
 */
export interface ExampleTakeaways {
  title: string;
  items: string[];
  tip?: string;
}

/** A word the lesson uses, explained in one plain sentence. */
export interface ExampleTerm {
  term: string;
  meaning: string;
}

export interface ExampleContent {
  title: string;
  /** What there is to do in the lesson, in about five words. It marks itself when it is done. */
  mission?: string;
  /** Qué enseña el ejemplo (intro). */
  summary: string;
  /** Qué mirar en la demo. */
  whatToWatch?: string;
  /** The new words that show up in the demo and in the code. */
  terms?: ExampleTerm[];
  /** Nota / aclaración. */
  note?: string;
  takeaways?: ExampleTakeaways;
}
