import { type MadeApiKeyWire } from "./shared/lib/account/api-key-copy.ts";
export interface MadeApiKey {
    key: string;
    /** What goes in the request as `made`. */
    made: MadeApiKeyWire;
}
/** Draw a key and seal its copy under this account's data key. */
export declare function makeApiKey(code: string): Promise<MadeApiKey>;
/** The key the server's answer is about, and whether it can be shown again. */
export declare function issuedKey(answer: unknown, mine: MadeApiKey): {
    key: string;
    keptCopy: boolean;
} | null;
/** Open the copy the server handed back for `keyId`. */
export declare function openApiKeyCopy(code: string, keyId: string, sealed: string): Promise<string>;
