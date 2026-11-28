/**
 * The words a tokenizer needs to tell the slots of a line apart. The shared
 * vocabulary in tokens.ts reads every assembler at once. A dialect swaps in
 * one instruction set's words, which reads that set more exactly: x86 has no
 * register called `a`, and NASM has no directive spelt with a dot.
 */
export interface Vocabulary {
  /** Words that open a statement as a directive. */
  directives: Set<string>
  /**
   * Dot-prefixed words that open a statement as a directive. When this is
   * null, every dot-prefixed word at the start of a statement is a label, as
   * NASM's local labels are.
   */
  dotDirectives: Set<string> | null
  /** Directives that make the word in front of them a name: `x equ 5`. */
  definitionDirectives: Set<string>
  /** Definition directives that can also qualify an operand: `byte`. */
  qualifiesAnOperand: Set<string>
  /** Words that qualify an operand: `qword`, `rel`, `ptr`. */
  sizeKeywords: Set<string>
  registers: Set<string>
  /** Directives that can stand inside an operand: `times 4 db 0`. */
  operandDirectives: Set<string>
  /**
   * Prefixes that join the instruction behind them into one mnemonic:
   * `rep movsb`.
   */
  prefixes: Set<string>
  /** Whether `%1` and `%%label` are NASM macro parameters and macro labels. */
  nasmMacros: boolean
  /**
   * A suffix that a register can carry, which is removed before the register
   * is looked up. ARM64 writes `v0.16b` for vector register `v0` read as
   * sixteen bytes.
   */
  registerSuffix?: RegExp
  /**
   * Words that qualify an operand when they end the line, such as ARM64's
   * condition codes in `csel x0, x1, x2, eq`. Anywhere else they are names,
   * so `hi` can still be a register alias in `ldr x0, [hi]`.
   */
  lineEndKeywords?: Set<string>
  /**
   * Whether `1b` and `1f` in an operand refer to the numeric label `1:`
   * behind or ahead, as they do to the GNU assembler.
   */
  numericLabelReferences?: boolean
  /**
   * Whether every register is written with a `$` in front, as MIPS writes
   * `$t0` and `$31`. A word after a `$` is then a register or a name, never a
   * hexadecimal number, and a word without one is never a register. The
   * registers are listed without the `$`.
   */
  dollarRegisters?: boolean
  /** Whether `#` always opens a comment, as it does to the MIPS assemblers. */
  hashComments?: boolean
  /** Whether `%count` in an operand is a macro parameter, as MARS writes one. */
  percentParameters?: boolean
}

export function wordSet(from: string): Set<string> {
  return new Set(from.split(/\s+/).filter(Boolean))
}

export function numbered(prefixes: string, from: number, to: number): string {
  const out: string[] = []
  for (const prefix of prefixes.split(" ")) {
    for (let index = from; index <= to; index++) out.push(prefix + index)
  }
  return out.join(" ")
}
