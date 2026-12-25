import IntWrapper from "../decoding/intWrapper.ts";
import { getMapColumnNames } from "../decoding/mapPropertyDecoder.ts";
import { decodePropertyColumn } from "../decoding/propertyDecoder.ts";
import type { Column } from "../metadata/tileset/tilesetMetadata.ts";
import type Vector from "./vector.ts";

type LazyPropertyColumn = {
    readonly metadata: Column;
    readonly numStreams: number;
    readonly numFeatures: number;
    /** Where the streams of the column start in the layer block. */
    readonly start: number;
    /** Set once the column is decoded. */
    vectors?: Vector[];
};

/**
 * The property columns of a layer, each decoded when it is first read.
 * Keeps the bytes of the layer block, which must not change until the columns are decoded.
 */
export class LazyPropertyVectors {
    private readonly columns: LazyPropertyColumn[] = [];
    private readonly vectorsByName = new Map<string, Vector | undefined>();
    private allVectors?: Vector[];

    constructor(private readonly layerBlock: Uint8Array) {}

    add(column: LazyPropertyColumn): void {
        this.columns.push(column);
    }

    /** Decodes the columns not read yet and returns the vectors of all of them, in the order of the tile. */
    getAll(): Vector[] {
        this.allVectors ??= this.columns.flatMap((column) => this.decode(column));
        return this.allVectors;
    }

    /**
     * Returns the last vector called `name`, decoding no column that cannot hold it.
     * A shared dictionary names its children the way a MAP column does.
     * Searches the columns once per name, as callers may ask for the same name for every feature.
     */
    get(name: string): Vector | undefined {
        const known = this.vectorsByName.get(name);
        if (known || this.vectorsByName.has(name)) return known;

        const vector = this.find(name);
        this.vectorsByName.set(name, vector);
        return vector;
    }

    private find(name: string): Vector | undefined {
        for (let i = this.columns.length - 1; i >= 0; i--) {
            const column = this.columns[i];
            if (!getMapColumnNames(column.metadata).includes(name)) continue;
            const vector = this.decode(column)
                .filter((vector) => vector.name === name)
                .pop();
            if (vector) return vector;
        }
        return undefined;
    }

    private decode(column: LazyPropertyColumn): Vector[] {
        column.vectors ??= [
            decodePropertyColumn(
                this.layerBlock,
                new IntWrapper(column.start),
                column.metadata,
                column.numStreams,
                column.numFeatures,
            ) ?? [],
        ].flat();
        return column.vectors;
    }
}
