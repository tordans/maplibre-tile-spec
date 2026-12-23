import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    createColumnMetadataForStruct,
    encodeSharedDictionary,
    encodeStructField,
} from "../decoding/decodingTestUtils.ts";
import { getMapColumnNames } from "../decoding/mapPropertyDecoder.ts";
import { decodePropertyColumn } from "../decoding/propertyDecoder.ts";
import { concatenateBuffers } from "../encoding/encodingUtils.ts";
import { encodeTile, type PropertyValue } from "../encoding/mltEncoder.ts";
import decodeTile from "../mltDecoder.ts";
import type FeatureTable from "./featureTable.ts";
import { LazyPropertyVectors } from "./lazyPropertyVectors.ts";

vi.mock("../decoding/mapPropertyDecoder.ts", { spy: true });
vi.mock("../decoding/propertyDecoder.ts", { spy: true });

beforeEach(() => {
    vi.clearAllMocks();
});

function decodeFixture(name: string): FeatureTable {
    return decodeTile(readFileSync(path.resolve(import.meta.dirname, "../../../test", `${name}.mlt`)))[0];
}

function decodeFeature(properties: Record<string, PropertyValue>): FeatureTable {
    return decodeTile(
        encodeTile([{ name: "layer", features: [{ geometry: { type: "Point", coordinates: [0, 0] }, properties }] }]),
    )[0];
}

describe("property columns of a decoded tile", () => {
    it("stay encoded until one is read", () => {
        decodeFixture("synthetic/0x01/props_mixed");

        expect(decodePropertyColumn).not.toHaveBeenCalled();
    });

    it("are decoded one at a time when read by name", () => {
        const table = decodeFixture("synthetic/0x01/props_mixed");

        expect(table.getPropertyVector("count")?.getValue(0)).toBe(42);
        expect(decodePropertyColumn).toHaveBeenCalledTimes(1);
    });

    it("are decoded once, however they are read", () => {
        const table = decodeFixture("synthetic/0x01/props_mixed");

        const count = table.getPropertyVector("count");

        expect(table.getPropertyVector("count")).toBe(count);
        expect(table.propertyVectors).toContain(count);
        expect(table.propertyVectors).toBe(table.propertyVectors);
        expect(decodePropertyColumn).toHaveBeenCalledTimes(table.propertyVectors.length);
    });

    it("stay encoded when the layer has no property of the name asked for", () => {
        const table = decodeFixture("synthetic/0x01/props_shared_dict_2_same_prefix");

        expect(table.getPropertyVector("name:")).toBeUndefined();
        expect(decodePropertyColumn).not.toHaveBeenCalled();
    });

    it("are searched once for a name the layer has no property of, however often it is asked for", () => {
        const table = decodeFixture("synthetic/0x01/props_mixed");
        table.getPropertyVector("missing");
        vi.mocked(getMapColumnNames).mockClear();

        expect(table.getPropertyVector("missing")).toBeUndefined();
        expect(getMapColumnNames).not.toHaveBeenCalled();
    });

    it("are found by the name of a shared dictionary child, without decoding the shared dictionary before it", () => {
        const table = decodeFixture("synthetic/0x01/props_shared_dict_2_same_prefix");
        const last = "name:he";

        expect(table.getPropertyVector(last)?.getValue(0)).toBe("A".repeat(30));
        expect(decodePropertyColumn).toHaveBeenCalledTimes(1);
    });

    it("are found by their column name when a shared dictionary child has no name", () => {
        const table = decodeFixture("synthetic/0x01/props_shared_dict_no_child_name");
        const names = table.propertyVectors.map((vector) => vector.name);

        expect(names.map((name) => table.getPropertyVector(name)?.name)).toEqual(names);
    });

    it("give the last of two columns with the same name", () => {
        const table = decodeFixture("malformed/0x01/duplicate_property_name");
        const [, last] = table.propertyVectors.filter((vector) => vector.name === "active");

        expect(table.getPropertyVector("active")).toBe(last);
    });

    it("give the last of two shared dictionary children with the same name", () => {
        const { lengthStream, dataStream } = encodeSharedDictionary(["first", "last"]);
        const children = [encodeStructField([0], [true]), encodeStructField([1], [true])];
        const vectors = new LazyPropertyVectors(concatenateBuffers(lengthStream, dataStream, ...children));
        const metadata = createColumnMetadataForStruct("name:", [{ name: "de" }, { name: "de" }]);
        vectors.add({ metadata, numStreams: 7, numFeatures: 1, start: 0 });

        expect(vectors.get("name:de")?.getValue(0)).toBe("last");
    });

    it("are read after a nested column with strings that stays encoded", () => {
        const table = decodeFeature({ nested: { key: "value", list: [1, 2.5, true] }, last: 7 });

        expect(table.getPropertyVector("last")?.getValue(0)).toBe(7);
        expect(decodePropertyColumn).toHaveBeenCalledTimes(1);
    });

    it("are read after a nested column without strings that stays encoded", () => {
        const table = decodeFeature({ nested: [1, 2.5, true], last: 7 });

        expect(table.getPropertyVector("last")?.getValue(0)).toBe(7);
        expect(decodePropertyColumn).toHaveBeenCalledTimes(1);
    });

    it("throw the error of a corrupt column on every read of it, not before", () => {
        const table = decodeFixture("malformed/0x01/string_dictionary_without_offsets");
        const message = 'Incomplete dictionary string column "val"';

        expect(() => table.getPropertyVector("val")).toThrow(new Error(message));
        expect(() => table.propertyVectors).toThrow(new Error(message));
    });
});
