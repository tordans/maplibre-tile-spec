import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import decodeTile from "../../mltDecoder.ts";

const TWO_FEATURES_SHARING_A_STRING = path.resolve(
    import.meta.dirname,
    "../../../../test/synthetic/0x01/props_offset_str.mlt",
);

afterEach(() => {
    vi.restoreAllMocks();
});

describe("StringDictionaryVector", () => {
    it("decodes a string that two features share once", () => {
        const [table] = decodeTile(readFileSync(TWO_FEATURES_SHARING_A_STRING));
        const decode = vi.spyOn(TextDecoder.prototype, "decode");

        const values = table.getFeatures().map((feature) => feature.properties.val);

        expect(values).toEqual(["A".repeat(30), "A".repeat(30)]);
        expect(decode).toHaveBeenCalledTimes(1);
    });
});
