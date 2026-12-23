import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import decodeTile from "../../mltDecoder.ts";
import BitVector from "../flat/bitVector.ts";
import { StringFsstDictionaryVector } from "./stringFsstDictionaryVector.ts";

const TWO_FEATURES_SHARING_A_STRING = path.resolve(
    import.meta.dirname,
    "../../../../test/synthetic/0x01/props_offset_str_fsst.mlt",
);

afterEach(() => {
    vi.restoreAllMocks();
});

describe("StringFsstDictionaryVector", () => {
    let indexBuffer: Uint32Array;
    let offsetBuffer: Uint32Array;
    let dictionaryBuffer: Uint8Array;
    let symbolOffsetBuffer: Uint32Array;
    let symbolTableBuffer: Uint8Array;
    let nullabilityBuffer: BitVector;

    beforeEach(() => {
        indexBuffer = new Uint32Array([0, 1, 2]);
        offsetBuffer = new Uint32Array([0, 5, 10]);
        dictionaryBuffer = new Uint8Array([
            /* mock data */
        ]);
        symbolOffsetBuffer = new Uint32Array([0, 3, 6]);
        symbolTableBuffer = new Uint8Array([
            /* mock data */
        ]);
        nullabilityBuffer = new BitVector(new Uint8Array([0b00000001]), 2);
    });

    it("should create an instance of StringFsstDictionaryVector", () => {
        const vector = new StringFsstDictionaryVector(
            "testVector",
            indexBuffer,
            offsetBuffer,
            dictionaryBuffer,
            symbolOffsetBuffer,
            symbolTableBuffer,
            nullabilityBuffer,
        );
        expect(vector).toBeInstanceOf(StringFsstDictionaryVector);
    });

    it("decodes a string that two features share once", () => {
        const [table] = decodeTile(readFileSync(TWO_FEATURES_SHARING_A_STRING));
        const decode = vi.spyOn(TextDecoder.prototype, "decode");

        const values = table.getFeatures().map((feature) => feature.properties.val);

        expect(values).toEqual(["A".repeat(30), "A".repeat(30)]);
        expect(decode).toHaveBeenCalledTimes(1);
    });
});
