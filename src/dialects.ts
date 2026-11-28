import {Dialect_x86, Dialect_arm64, Dialect_mips} from "./parser.terms.js"
import {Vocabulary} from "./vocabulary.js"
import {x86Vocabulary} from "./x86-64-vocabulary.js"
import {arm64Vocabulary} from "./arm64-vocabulary.js"
import {mipsVocabulary} from "./mips-vocabulary.js"

/**
 * Each dialect of the grammar, with the vocabulary its tokenizer reads. To add
 * an instruction set, name a dialect in `@dialects` in assembly.grammar, write
 * its vocabulary in a file of its own, and list it here.
 */
export const dialectVocabularies: Array<[number, Vocabulary]> = [
  [Dialect_x86, x86Vocabulary],
  [Dialect_arm64, arm64Vocabulary],
  [Dialect_mips, mipsVocabulary]
]
