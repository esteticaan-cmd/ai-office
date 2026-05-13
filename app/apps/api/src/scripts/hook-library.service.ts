import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Hook {
  id: string;
  type: string;
  template: string;
  function?: string;
}

export interface FormatSpec {
  id: string;
  desc: string;
  duration: number;
}

export interface HookLibrary {
  version: number;
  lang: string;
  marketplace_context: string;
  hooks: Hook[];
  formats: FormatSpec[];
  ctas: string[];
}

@Injectable()
export class HookLibraryService implements OnModuleInit {
  private readonly log = new Logger(HookLibraryService.name);
  private library!: HookLibrary;

  onModuleInit() {
    const path = process.env.HOOK_LIBRARY_PATH
      ?? join(process.cwd(), '..', '..', 'prompts', 'viral-hooks.ru.json');
    this.library = JSON.parse(readFileSync(path, 'utf8'));
    this.log.log(`Loaded ${this.library.hooks.length} hooks, ${this.library.formats.length} formats`);
  }

  all(): HookLibrary {
    return this.library;
  }

  sample(count: number, formats?: string[]): Hook[] {
    const pool = formats?.length
      ? this.library.hooks.filter(h => formats.includes(h.type))
      : this.library.hooks;
    return shuffle([...pool]).slice(0, count);
  }

  formatById(id: string): FormatSpec | undefined {
    return this.library.formats.find(f => f.id === id);
  }
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
