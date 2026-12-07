// What signing in asks once, beyond the code itself.
//
// Asked at setup because there is nobody to ask later (owner 2026-08-25: a backup program has to
//    settle at the start what to do about a name that is already in use). A question in the middle
//    of an upload is a question an unattended job never answers, and a job that waits has stopped.
//
// It lives outside `login` so the answer-reading is testable and the command stays one thing.
//    What counts as which answer is in `collision.ts`, which a test can reach without a terminal.
//
// Silent when nobody is there. A scripted setup gets no question and records no answer, which
//   reads as the default — rename, which destroys nothing.

import { ANSWER_NUMBER, COLLISION_MEANS, hasChosen, readAnswer, setChoice } from "./collision.ts";
import { BINARY_NAME, VERSION } from "./product.ts";
import { promptLine, stdinIsATerminal } from "./prompt.ts";

/**
 * The one question setup asks about uploads.
 *
 * Call this outside `holdTerminal`. Inside it the terminal is in raw mode, where a line prompt
 *    never sees a line.
 */
export async function askAboutCollisions(say: (line: string) => void): Promise<void> {
  if ((await hasChosen()) || !stdinIsATerminal()) return;
  say(``);
  say(`When a file with that name is already in the drive:`);
  say(`  ${ANSWER_NUMBER.rename}  ${COLLISION_MEANS.rename}`);
  say(`  ${ANSWER_NUMBER.overwrite}  ${COLLISION_MEANS.overwrite}`);
  const choice = readAnswer(await promptLine(`[${ANSWER_NUMBER.rename}] `));
  await setChoice(choice, VERSION, new Date());
  say(`${choice}: ${COLLISION_MEANS[choice]}  Change it: ${BINARY_NAME} on-collision <rename|overwrite>`);
}
