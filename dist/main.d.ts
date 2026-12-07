#!/usr/bin/env node
/**
 * Commands the help text announces but this version cannot run.
 *
 * Announced-and-unfinished is not the same as unknown, and an agent needs to tell them apart:
 *    unknown means "you guessed the name wrong, try again", unfinished means "stop, this will not
 *    work however you spell it". They get different exit codes for exactly that reason.
 *
 * Empty is the goal, not an oversight. Everything help names, this version runs.
 */
export declare const NOT_BUILT_YET: readonly string[];
export declare function run(argv: readonly string[]): Promise<number>;
