/**
 * Make this program able to write and read compression flag 0x02. Safe to call more than once.
 *
 * Called from the file-list flow rather than from the entry point, and that is deliberate: the
 *    package is a library and an MCP server as well as a command, and a list opened through any of
 *    those doors has to be able to expand a zstd frame the browser wrote. Putting it here also
 *    means `nmts --help` never loads it.
 */
export declare function registerNodeZstd(): void;
/** For tests that need this process to look like a build with no encoder. */
export declare function forgetNodeZstd(): void;
