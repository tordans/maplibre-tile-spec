import { readFileSync } from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { describe, it } from "vitest";
import decodeTile from "../mltDecoder.ts";
import type Vector from "./vector.ts";

const tiles = ["omt/14_8299_10748", "omt/12_3229_2032_big_transportation", "omt/8_132_170"];

function readValues(vector: Vector | undefined): void {
    for (let row = 0; row < (vector?.size ?? 0); row++) vector?.getValue(row);
}

describe("read the properties of a tile", () => {
    it.for(tiles)("%s", async (name, { bench }) => {
        const mlt = readFileSync(new URL(`../../../test/expected/0x01/${name}.mlt`, import.meta.url));
        const mvt = readFileSync(new URL(`../../../test/fixtures/${name}.mvt`, import.meta.url));

        await bench.compare(
            bench("MLT, none", () => {
                decodeTile(mlt);
            }),
            bench("MLT, only 'class'", () => {
                for (const table of decodeTile(mlt)) readValues(table.getPropertyVector("class"));
            }),
            bench("MLT, all", () => {
                for (const table of decodeTile(mlt)) table.propertyVectors.forEach(readValues);
            }),
            bench("MVT, all", () => {
                for (const layer of Object.values(new VectorTile(new PbfReader(mvt)).layers)) {
                    for (let row = 0; row < layer.length; row++) layer.feature(row);
                }
            }),
        );
    });
});
