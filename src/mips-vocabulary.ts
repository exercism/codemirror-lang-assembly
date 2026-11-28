import {Vocabulary, numbered, wordSet} from "./vocabulary.js"

/** The directives of MARS, the MIPS simulator used by Exercism's test runner. */
export const DIRECTIVES = wordSet(`
  .text .data .ktext .kdata .globl .extern
  .word .half .byte .float .double .ascii .asciiz .space .align
  .eqv .macro .end_macro .include .set
`)

/** The directives that write data, which make the label in front a variable. */
export const DATA_DIRECTIVES = wordSet(`.word .half .byte .float .double .ascii .asciiz .space`)

/**
 * The registers by number and by name, and the floating point registers. They
 * are listed without the `$` that MIPS writes in front of every register.
 */
export const REGISTER_NAMES = wordSet(`
  zero at v0 v1 ${numbered("a", 0, 3)} ${numbered("t", 0, 9)} ${numbered("s", 0, 7)}
  k0 k1 gp sp fp ra
`)

export const REGISTERS = new Set([
  ...REGISTER_NAMES,
  ...wordSet(numbered("", 0, 31)),
  ...wordSet(numbered("f", 0, 31))
])

/** The registers as they are written, with the `$`, for completion. */
export const WRITTEN_REGISTERS = [
  ...[...REGISTER_NAMES].map((name) => "$" + name),
  ...numbered("$f", 0, 31).split(" "),
  ...numbered("$", 0, 31).split(" ")
]

export const mipsVocabulary: Vocabulary = {
  // MARS spells every directive with a dot, and every label has a colon.
  directives: new Set(),
  dotDirectives: DIRECTIVES,
  definitionDirectives: new Set(),
  qualifiesAnOperand: new Set(),
  sizeKeywords: new Set(),
  registers: REGISTERS,
  operandDirectives: new Set(),
  prefixes: new Set(),
  nasmMacros: false,
  dollarRegisters: true,
  hashComments: true,
  percentParameters: true
}
