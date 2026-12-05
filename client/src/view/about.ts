// The name of the game and its author (5 Dec 2026: the game is renamed "Cane, Salt & Gunpowder").
// One place for the title, so the splash screen, the logs and the help all say the same. Text lives in data/about.json.
import about from '../data/about.json';

export interface About {
  title: string;
  subtitle: string;
  author: string;
  email: string;
  tagline: string;
  goal: string;
}

export const ABOUT: About = about;

/** "Cane, Salt & Gunpowder - by AZap (lexdev101@gmail.com)" */
export function creditLine(a: About = ABOUT): string {
  return `${a.title} - by ${a.author} (${a.email})`;
}
