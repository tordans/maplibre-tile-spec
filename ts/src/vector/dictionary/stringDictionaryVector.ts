import { VariableSizeVector } from "../variableSizeVector.ts";
import type BitVector from "../flat/bitVector.ts";
import { decodeString } from "../../decoding/decodingUtils.ts";

export class StringDictionaryVector extends VariableSizeVector<Uint8Array, string> {
    /** The string of each dictionary entry read so far, so that rows sharing an entry decode it once. */
    private decodedValues?: (string | undefined)[];

    constructor(
        name: string,
        private readonly indexBuffer: Uint32Array,
        offsetBuffer: Uint32Array,
        dictionaryBuffer: Uint8Array,
        nullabilityBuffer?: BitVector,
    ) {
        super(name, offsetBuffer, dictionaryBuffer, nullabilityBuffer ?? indexBuffer.length);
        this.indexBuffer = indexBuffer;
    }

    protected getValueFromBuffer(index: number): string {
        const offset = this.indexBuffer[index];
        this.decodedValues ??= new Array(this.offsetBuffer.length - 1);
        let value = this.decodedValues[offset];
        if (value === undefined) {
            value = decodeString(this.dataBuffer, this.offsetBuffer[offset], this.offsetBuffer[offset + 1]);
            this.decodedValues[offset] = value;
        }
        return value;
    }
}
