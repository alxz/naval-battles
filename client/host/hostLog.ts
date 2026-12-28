import { writeFileSync } from 'node:fs';

const MAX_LINES = 20000;

/** AU2-13: the log of the host: every line with the game's clock, on the screen, in memory (/log) and in a file. */
export class HostLog {
  readonly lines: string[] = [];
  readonly file: string;
  private readonly clock: () => string;

  constructor(file: string, clock: () => string) {
    this.file = file;
    this.clock = clock;
  }

  /** A line with the time. */
  add(line: string): void {
    const text = `${this.clock()}  ${line}`;
    this.lines.push(text);
    if (this.lines.length > MAX_LINES) this.lines.splice(0, 1000);
    console.log(text);
  }

  text(): string {
    return this.lines.join('\n') + '\n';
  }

  save(): void {
    writeFileSync(this.file, this.text());
  }
}
