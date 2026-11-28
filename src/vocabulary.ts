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
