import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import decodeTile from "../../mltDecoder.ts";

// The strings of the last tile are nearly all distinct, so there the cache saves nothing.
const tiles = ["omt/14_8299_10748", "omt/12_3229_2032_big_transportation", "amazon/5_5_11"];

describe("decode a tile and read every property", () => {
    it.for(tiles)("%s", async (name, { bench }) => {
        const tile = readFileSync(new URL(`../../../../test/expected/0x01/${name}.mlt`, import.meta.url));

        await bench(name, () => {
            for (const table of decodeTile(tile)) {
                for (const vector of table.propertyVectors) {
                    for (let row = 0; row < vector.size; row++) vector.getValue(row);
                }
            }
        }).run();
    });
});
