import {Vocabulary, numbered, wordSet} from "./vocabulary.js"

/** The GNU assembler's directives, as AArch64 code uses them. */
export const DIRECTIVES = wordSet(`
  .text .data .bss .section .pushsection .popsection .previous .subsection
  .global .globl .local .weak .weakref .hidden .protected .internal
  .type .size .extern .ident .file .loc .end
  .equ .set .equiv .eqv .req .unreq
  .byte .hword .short .2byte .word .int .long .4byte .quad .xword .dword .8byte
  .octa .ascii .asciz .string .float .single .double
  .zero .space .skip .fill .lcomm .comm .sleb128 .uleb128
  .align .balign .balignw .balignl .p2align .p2alignw .p2alignl .org
  .macro .endm .exitm .purgem .altmacro .noaltmacro
  .rept .irp .irpc .endr
  .if .ifdef .ifndef .ifeq .ifne .ifgt .ifge .iflt .ifle .ifb .ifnb .ifc .ifnc
  .else .elseif .endif
  .include .incbin .err .error .warning .print .abort
  .arch .arch_extension .cpu .inst .ltorg .pool .variant_pcs .tlsdesccall
  .func .endfunc .struct
`)

/** The directives that write data, which make the label in front a variable. */
export const DATA_DIRECTIVES = wordSet(`
  .byte .hword .short .2byte .word .int .long .4byte .quad .xword .dword .8byte
  .octa .ascii .asciz .string .float .single .double .zero .space .skip .fill
`)

/** The section names that a Linux program uses. */
export const SECTIONS = wordSet(`.text .data .bss .rodata .note.GNU-stack`)

/**
 * The general purpose registers and their aliases, the floating point and
 * vector registers, the SVE registers, and the system registers that a user
 * program can read.
 */
export const REGISTERS = wordSet(`
  ${numbered("x w", 0, 30)} sp wsp xzr wzr lr fp ip0 ip1
  ${numbered("v b h s d q z", 0, 31)} ${numbered("p", 0, 15)}
  nzcv fpcr fpsr tpidr_el0 tpidrro_el0 cntvct_el0 cntfrq_el0 dczid_el0 ctr_el0
`)

/** Shifts and extensions that follow an operand: `x1, lsl #3`. */
export const SHIFTS = wordSet(`
  lsl lsr asr ror msl
  uxtb uxth uxtw uxtx sxtb sxth sxtw sxtx
`)

/** The relocation operators written between colons: `:lo12:msg`. */
export const RELOCATIONS = wordSet(`
  lo12 got got_lo12 pg_hi21 pg_hi21_nc
  abs_g0 abs_g0_nc abs_g0_s abs_g1 abs_g1_nc abs_g1_s
  abs_g2 abs_g2_nc abs_g2_s abs_g3
  tlsdesc tlsdesc_lo12 gottprel gottprel_lo12
  tprel_hi12 tprel_lo12 tprel_lo12_nc tprel_g0 tprel_g0_nc tprel_g1 tprel_g1_nc tprel_g2
  dtprel_hi12 dtprel_lo12 dtprel_lo12_nc dtprel_g0 dtprel_g0_nc dtprel_g1 dtprel_g1_nc dtprel_g2
`)

/** The condition codes, written after `b.` and as the last operand of `csel`. */
export const CONDITIONS = wordSet(`eq ne cs hs cc lo mi pl vs vc hi ls ge lt gt le al nv`)

export const arm64Vocabulary: Vocabulary = {
  // The GNU assembler spells every directive with a dot.
  directives: new Set(),
  dotDirectives: DIRECTIVES,
  // `count .req x19` names `count` as an alias for a register.
  definitionDirectives: wordSet(".req"),
  qualifiesAnOperand: new Set(),
  sizeKeywords: new Set([...SHIFTS, ...RELOCATIONS]),
  registers: REGISTERS,
  operandDirectives: new Set(),
  prefixes: new Set(),
  nasmMacros: false,
  // `v0.16b`, `v1.4s` and `v2.d` are `v0`, `v1` and `v2`.
  registerSuffix: /\.\d*[bhsdq]$/,
  lineEndKeywords: CONDITIONS,
  numericLabelReferences: true
}
