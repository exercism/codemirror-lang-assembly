import {ExternalTokenizer, InputStream, Stack} from "@lezer/lr"
import {
  Mnemonic,
  DirectiveName,
  MacroName,
  Label,
  Register,
  SizeKeyword,
  Identifier,
  Number,
  ImmediatePrefix,
  Here,
  Star,
  Slash,
  Percent,
  StatementComment,
  AssignOp,
  Equals,
  BlockOpen,
  BraceOpen,
  RawString,
  OperandDirective,
  MacroParameter
} from "./parser.terms.js"
import {Vocabulary, numbered, wordSet} from "./vocabulary.js"
import {dialectVocabularies} from "./dialects.js"

const enum Ch {
  EOF = -1,
  Tab = 9,
  Newline = 10,
  VerticalTab = 11,
  FormFeed = 12,
  Return = 13,
  Space = 32,
  Bang = 33,
  Quote = 34,
  Hash = 35,
  Dollar = 36,
  Percent = 37,
  Apostrophe = 39,
  ParenL = 40,
  ParenR = 41,
  BracketL = 91,
  BracketR = 93,
  Plus = 43,
  Minus = 45,
  Dot = 46,
  Slash = 47,
  Zero = 48,
  One = 49,
  Nine = 57,
  Colon = 58,
  Semicolon = 59,
  Equals = 61,
  Backslash = 92,
  Question = 63,
  At = 64,
  UpperA = 65,
  UpperF = 70,
  UpperZ = 90,
  Underscore = 95,
  LowerA = 97,
  LowerB = 98,
  LowerF = 102,
  LowerZ = 122,
  Star = 42,
  Backtick = 96,
  UpperC = 67,
  BraceL = 123
}

function isDigit(ch: number): boolean {
  return ch >= Ch.Zero && ch <= Ch.Nine
}

function isHexDigit(ch: number): boolean {
  return (
    isDigit(ch) ||
    (ch >= Ch.UpperA && ch <= Ch.UpperF) ||
    (ch >= Ch.LowerA && ch <= Ch.LowerF)
  )
}

// Anything above ASCII counts as a letter. Assembly has no character set worth
// the name, and a symbol with an accent in it, or a zero-width space that a
// listing dragged in, is still part of the word it stands inside.
function isLetter(ch: number): boolean {
  return (
    (ch >= Ch.UpperA && ch <= Ch.UpperZ) || (ch >= Ch.LowerA && ch <= Ch.LowerZ) || ch > 127
  )
}

// A word may open with a dot, because that is how gas spells a directive and
// how NASM spells a local label; with an `@` or a `?`, because that is how MASM
// spells a name the programmer did not choose; and with a backslash, because
// that is how a gas macro spells its own arguments (`\1`, `\@`).
function isWordStart(ch: number): boolean {
  return (
    isLetter(ch) ||
    ch == Ch.Underscore ||
    ch == Ch.Dot ||
    ch == Ch.Question ||
    ch == Ch.At ||
    ch == Ch.Backslash
  )
}

// `@` closes a word as well as opening one: `printf@PLT` is one symbol, and the
// relocation on the end of it is not a comment.
function isWordChar(ch: number): boolean {
  return (
    isLetter(ch) ||
    isDigit(ch) ||
    ch == Ch.Underscore ||
    ch == Ch.Dot ||
    ch == Ch.Question ||
    ch == Ch.Dollar ||
    ch == Ch.At
  )
}

function pastesAName(ch: number): boolean {
  return isLetter(ch) || ch == Ch.Underscore || ch == Ch.At
}

function isSpace(ch: number): boolean {
  return ch == Ch.Space || ch == Ch.Tab || ch == Ch.VerticalTab || ch == Ch.FormFeed
}


/**
 * What an assembler does with a word that stands where a statement stands, and
 * which no instruction set can claim. Everything here is the assembler's own
 * vocabulary: reserving storage, naming a section, opening a macro.
 *
 * `set` and `res` are missing on purpose. Both are directives to some
 * assemblers and instructions to the Z80, and an instruction is the commoner
 * reading; a directive spelt `set` is nearly always preceded by the name it
 * sets, which the label rule catches first.
 */
export const DIRECTIVES = wordSet(`
  db dw dd dq dt do ddq dqword dz
  defb defw defl defs defm dm dc ds dcb
  resb resw resd resq rest reso resy resz rb rw rd rq rt
  byte sbyte word sword dword sdword fword qword tbyte oword
  real4 real8 real10
  equ label textequ catstr
  struc endstruc struct ends union record
  macro endmacro endm rept endr irp irpc times purge
  proc endp local
  section segment org end entry format model stack heap assume invoke
  public global globl extern extrn common comm static
  include includelib incbin
  bits use16 use32 use64 cpu default
  align alignb even cnop
  if else elseif endif ifdef ifndef ife
  list nolist page title subttl xdef xref opt
`)

/**
 * The dot-prefixed vocabulary: the GNU assembler's, and the MASM, LC-3 and VAX
 * words that borrowed the spelling. It is a closed list because a dot-prefixed
 * word that is not on it is a label: NASM spells a local label `.loop` and
 * writes no colon after it, and every assembler that took the convention did
 * the same.
 */
export const DOT_DIRECTIVES = wordSet(`
  .model .stack .code .const .startup .exit .dosseg .fardata .radix .seq
  .alpha .cref .nocref .lall .sall .xall .listall .repeat .until .untilcxz
  .while .endw .break .continue .186 .286 .386 .386p .486 .586 .686 .8086
  .8087 .mmx .xmm .k3d .no87
  .orig .stringz .blkw .blkb .blkl .blkd .entry .rsset .rsreset .definelabel
  .align16 .asg .eval .newblock .usect .sect .label .field .bes

  .abort .align .altmacro .arch .arch_extension .arm .ascii .asciz .asciiz
  .att_syntax .balign .balignw .balignl .bss .byte .code .code16 .code32
  .code64 .comm .common .cpu .data .dc .dcb .double .ds .eabi_attribute .eject
  .else .elseif .end .endef .endfunc .endif .endm .endmacro .endr .equ .equiv
  .eqv .err .error .exitm .extern .fail .file .fill .float .fnend .fnstart
  .fpu .func .global .globl .gnu_attribute .handlerdata .hidden .hword .ident
  .if .ifb .ifc .ifdef .ifeq .ifge .ifgt .ifle .iflt .ifnb .ifnc .ifndef
  .ifne .incbin .include .inst .int .intel_syntax .internal .irp .irpc .lcomm
  .line .linkonce .list .llong .loc .local .long .ltorg .macro .movsp .mri
  .noaltmacro .nolist .octa .org .p2align .p2alignl .p2alignw .pad
  .personality .personalityindex .pool .popsection .previous .print
  .protected .psize .purgem .pushsection .quad .rept .req .rodata .save
  .sbttl .scl .section .seh_endprologue .seh_endproc .seh_proc .seh_pushreg
  .seh_stackalloc .set .setfp .short .single .size .skip .sleb128 .space
  .stabd .stabn .stabs .string .string8 .string16 .struct .subsection .symver
  .syntax .tag .text .thumb .thumb_func .thumb_set .title .type .uleb128
  .unreq .val .version .vsave .warning .weak .weakref .word .zero
`)

/**
 * A directive that can only follow the name it is about. This is what tells a
 * label from a mnemonic on a line that writes no colon: `bdos equ 5h` names
 * `bdos`, and `message db 'x'` names `message`, because neither `equ` nor `db`
 * can open a statement of its own once a word already has.
 */
const DEFINITION_DIRECTIVES = wordSet(`
  db dw dd dq dt do ddq dz defb defw defl defs defm dm
  dc dcb dc.b dc.w dc.l dc.s dc.d ds.b ds.w ds.l ds.s ds.d dcb.b dcb.w dcb.l
  resb resw resd resq rest reso resy resz rb rw rq
  byte sbyte word sword dword sdword fword qword tbyte oword
  real4 real8 real10
  equ set assign label textequ catstr
  proc macro struc struct segment section union record ends endp endm
  .equ .set .equiv .byte .word .long .quad .short .hword .int .octa .single
  .double .float .ascii .asciz .asciiz .string .space .skip .zero .fill
  .comm .lcomm .globl .global .type .size .req .struct
`)

/**
 * The subset of the above that is also written in front of an operand rather
 * than in front of a name. `msg BYTE "hi"` declares `msg`, and
 * `mov byte ptr [x], 1` does not declare `mov`; the `ptr` behind it is what
 * says so.
 */
const QUALIFIES_AN_OPERAND = wordSet(`
  byte sbyte word sword dword sdword fword qword tbyte oword
  real4 real8 real10
`)

/**
 * A word that qualifies an operand rather than being one. Intel syntax writes
 * the width of a memory reference in front of it, and MASM writes several more
 * things the same way.
 */
export const SIZE_KEYWORDS = wordSet(`
  byte sbyte word sword dword sdword fword qword tbyte oword yword zword
  xmmword ymmword zmmword real4 real8 real10
  ptr offset short near far dup rel seg wrt strict abs sizeof lengthof
`)

/**
 * Registers, from every instruction set the corpus this was measured against
 * carries. A list is the only way to know one: a register is spelt like any
 * other word, and the assembler that reads it is the only thing that knows
 * `d0` names one and `msg` does not.
 *
 * A prefix is stripped before the lookup, so `%eax`, `$t0` and `eax` all land
 * on the same entry, and an assembler that writes no prefix is read as well as
 * one that insists on it. The cost is a label named `a` or `x` read as a
 * register, which is the trade every assembly highlighter makes.
 */
export const REGISTERS = wordSet(`
  ${numbered("r", 0, 31)} ${numbered("x w", 0, 31)} ${numbered("f", 0, 31)}
  ${numbered("d", 0, 31)} ${numbered("s", 0, 31)} ${numbered("q", 0, 31)}
  ${numbered("b h v", 0, 31)} ${numbered("t", 0, 9)} ${numbered("a", 0, 7)}
  ${numbered("v", 0, 1)} ${numbered("k", 0, 7)} ${numbered("cr", 0, 8)}
  ${numbered("dr", 0, 7)} ${numbered("st mm", 0, 7)}
  ${numbered("xmm ymm zmm", 0, 31)} ${numbered("ft fs fa", 0, 11)}
  al ah bl bh cl ch dl dh sil dil spl bpl
  ax bx cx dx si di sp bp ip
  eax ebx ecx edx esi edi esp ebp eip eflags
  rax rbx rcx rdx rsi rdi rsp rbp rip rflags flags
  r8b r9b r10b r11b r12b r13b r14b r15b
  r8w r9w r10w r11w r12w r13w r14w r15w
  r8d r9d r10d r11d r12d r13d r14d r15d
  cs ds es fs gs ss st
  lr pc fp sb sl cpsr spsr apsr xzr wzr wsp
  a1 a2 a3 a4 v1 v2 v3 v4 v5 v6 v7 v8
  sr ccr usp ssp vbr sfc dfc
  a b c d e f h l i m p r s x y z
  af bc de hl ix iy ixh ixl iyh iyl psw acc dptr
  zero at gp tp ra hi lo ctr xer msr
  xl xh yl yh zl zh
`)

/** The shared vocabulary, which reads every assembler at once. */
const generic: Vocabulary = {
  directives: DIRECTIVES,
  dotDirectives: DOT_DIRECTIVES,
  definitionDirectives: DEFINITION_DIRECTIVES,
  qualifiesAnOperand: QUALIFIES_AN_OPERAND,
  sizeKeywords: SIZE_KEYWORDS,
  registers: REGISTERS,
  operandDirectives: new Set(),
  prefixes: new Set(),
  nasmMacros: false
}

function vocabularyFor(stack: Stack): Vocabulary {
  for (const [dialect, vocabulary] of dialectVocabularies) {
    if (stack.dialectEnabled(dialect)) return vocabulary
  }
  return generic
}

/**
 * Every word, number and sigil, read against the slot it stands in. The parser
 * is asked which slot that is rather than told: a mnemonic can only stand where
 * a statement can begin, so `stack.canShift(Mnemonic)` is the question, and the
 * answer separates `byte` the directive from `byte` the size, and `a` the
 * mnemonic-shaped word from `a` the accumulator.
 */
export const words = new ExternalTokenizer((input, stack) => {
  const start = input.next
  if (start == Ch.EOF) return

  const statement = stack.canShift(Mnemonic)
  const vocabulary = vocabularyFor(stack)

  if (isDigit(start)) {
    // `1:` and `2:` are how gas writes a label it does not want to name.
    if (statement && digitsThenColon(input)) return acceptLabel(input)
    // `1b` and `1f` jump back and forward to the nearest `1:`.
    if (!statement && vocabulary.numericLabelReferences && numericLabelReference(input)) {
      return input.acceptToken(Identifier)
    }
    scanNumber(input)
    return input.acceptToken(Number)
  }

  if (start == Ch.Dollar) return dollar(input, statement, vocabulary)
  if (start == Ch.Percent) return percent(input, statement, vocabulary)
  if (start == Ch.Hash) {
    if (vocabulary.hashComments) return operatorOrComment(input, true, StatementComment)
    return hash(input, statement)
  }

  // A star in column one is a comment to the 68000 assemblers and to MASM, and
  // a slash in column one is one to the PDP-8's. Anywhere else the one
  // multiplies and the other divides, and anywhere else is where the parser has
  // already begun reading operands.
  if (start == Ch.Star) return operatorOrComment(input, statement, Star)
  if (start == Ch.Slash) return operatorOrComment(input, statement, Slash)

  // A capital C opening a statement is GNU MP's comment character, and GNU MP
  // is the assembly that ships inside everybody else's tree. It has to be the
  // whole of the word: `CALL` is a mnemonic and `C:` is a label.
  if (start == Ch.UpperC && statement && isSpace(input.peek(1))) {
    input.advance()
    return operatorOrComment(input, true, StatementComment)
  }

  // `=` opens a statement or stands inside an operand, and the two are told
  // apart here rather than in the grammar, where one rule would have to guess.
  if (start == Ch.Equals) {
    input.advance()
    return input.acceptToken(statement ? AssignOp : Equals)
  }

  // gas writes the location counter as a bare dot, which is a word start
  // everywhere else.
  if (start == Ch.Dot && !isWordChar(input.peek(1))) {
    input.advance()
    return input.acceptToken(Here)
  }

  if (isWordStart(start)) {
    const word = scanWord(input)
    return statement
      ? acceptStatementWord(input, word, vocabulary)
      : acceptOperandWord(input, word, vocabulary)
  }
})

/** `$1F` is hexadecimal, `$t0` is a register and `$` alone is here. */
function dollar(input: InputStream, statement: boolean, vocabulary: Vocabulary): void {
  if (input.peek(1) == Ch.Dollar) {
    input.advance()
    input.advance()
    return input.acceptToken(Here)
  }

  // To MIPS, `$a0` and `$31` are registers, and `$` opens nothing else.
  if (vocabulary.dollarRegisters && isWordChar(input.peek(1))) {
    input.advance()
    const word = scanWord(input)
    return input.acceptToken(vocabulary.registers.has(word.toLowerCase()) ? Register : Identifier)
  }

  if (isHexDigit(input.peek(1))) {
    let offset = 1
    while (isHexDigit(input.peek(offset))) offset++
    // `$a0` is a MIPS register and `$a0` is a 6502 address, and only a word
    // that cannot be read as hexadecimal settles it. Hexadecimal wins the tie,
    // because an assembler that prefixes its registers writes far fewer of
    // them than one that prefixes its addresses writes addresses.
    if (!isWordChar(input.peek(offset))) {
      while (offset-- > 0) input.advance()
      return input.acceptToken(Number)
    }
  }

  if (isWordStart(input.peek(1)) || isHexDigit(input.peek(1))) {
    input.advance()
    const word = scanWord(input)
    return statement
      ? acceptStatementWord(input, word, vocabulary)
      : acceptOperandWord(input, word, vocabulary)
  }

  input.advance()
  input.acceptToken(Here)
}

/** `%macro` opens a statement, `%eax` is a register and `%1010` is binary. */
function percent(input: InputStream, statement: boolean, vocabulary: Vocabulary): void {
  const after = input.peek(1)

  if (vocabulary.nasmMacros && nasmMacroWord(input, statement)) return

  if (statement && (isWordStart(after) || after == Ch.Percent)) {
    input.advance()
    if (input.next == Ch.Percent) input.advance()
    scanWord(input)
    return input.acceptToken(MacroName)
  }

  if (isWordStart(after)) {
    input.advance()
    const word = scanWord(input)
    if (vocabulary.percentParameters) return input.acceptToken(MacroParameter)
    return acceptOperandWord(input, word, vocabulary)
  }

  // `%1010` is binary to a Motorola assembler and `7%3` is a remainder to
  // everyone else, and what stands in front of the sign is what tells them
  // apart: a literal opens an operand and a remainder joins two.
  if (isDigit(after) && !followsAValue(input)) {
    input.advance()
    scanNumber(input)
    return input.acceptToken(Number)
  }

  input.advance()
  input.acceptToken(Percent)
}

/**
 * NASM gives `%` three more jobs inside a macro. `%1` is a parameter, `%%end`
 * is a label local to one expansion of the macro, and `%$x` is local to a
 * context. A label of either kind may open a statement: `%%end:`.
 */
function nasmMacroWord(input: InputStream, statement: boolean): boolean {
  const after = input.peek(1)

  if (isDigit(after) || ((after == Ch.Plus || after == Ch.Minus) && isDigit(input.peek(2)))) {
    if (followsAValue(input)) return false
    input.advance()
    if (!isDigit(input.next)) input.advance()
    while (isDigit(input.next)) input.advance()
    input.acceptToken(MacroParameter)
    return true
  }

  let offset = 1
  if (after == Ch.Percent) offset = 2
  else if (after == Ch.Dollar) {
    offset = 2
    while (input.peek(offset) == Ch.Dollar) offset++
  } else return false
  if (!isWordStart(input.peek(offset))) return false

  for (let i = 0; i < offset; i++) input.advance()
  scanWord(input)
  if (statement) {
    if (input.next == Ch.Colon) input.advance()
    input.acceptToken(Label)
  } else {
    input.acceptToken(Identifier)
  }
  return true
}

function followsAValue(input: InputStream): boolean {
  const behind = input.peek(-1)
  return isWordChar(behind) || behind == Ch.ParenR || behind == Ch.BracketR
}

function operatorOrComment(input: InputStream, statement: boolean, operator: number): void {
  input.advance()
  if (!statement) return input.acceptToken(operator)

  while (input.next != Ch.Newline && input.next != Ch.Return && input.next != Ch.EOF) {
    input.advance()
  }
  input.acceptToken(StatementComment)
}

/** `#define` opens a statement; `#42` prefixes an immediate. */
function hash(input: InputStream, statement: boolean): void {
  if (statement && isWordStart(input.peek(1))) {
    input.advance()
    scanWord(input)
    return input.acceptToken(MacroName)
  }

  input.advance()
  input.acceptToken(ImmediatePrefix)
}

function scanWord(input: InputStream): string {
  let word = String.fromCharCode(input.next)
  input.advance()
  // A gas macro pastes its arguments into a name: `.copy_\str:` and
  // `.loop\@:` are one label each.
  while (isWordChar(input.next) || (input.next == Ch.Backslash && pastesAName(input.peek(1)))) {
    word += String.fromCharCode(input.next)
    input.advance()
  }
  return word
}

/**
 * A number is read to the end of what it is spelt with rather than by radix,
 * because the radix is written in four places: in front (`0x1F`), behind
 * (`1Fh`), as a sigil (`$1F`) and nowhere at all. Nothing that opens with a
 * digit is a symbol in any assembler, so reading the whole run costs nothing
 * and spares the tokenizer four spellings of the same thing.
 */
function scanNumber(input: InputStream): void {
  input.advance()
  for (;;) {
    const ch = input.next
    if (isLetter(ch) || isDigit(ch) || ch == Ch.Underscore) input.advance()
    else if (ch == Ch.Dot && isDigit(input.peek(1))) input.advance()
    else break
  }
}

function numericLabelReference(input: InputStream): boolean {
  let offset = 0
  while (isDigit(input.peek(offset))) offset++
  const suffix = input.peek(offset)
  if ((suffix != Ch.LowerB && suffix != Ch.LowerF) || isWordChar(input.peek(offset + 1))) {
    return false
  }
  for (let i = 0; i <= offset; i++) input.advance()
  return true
}

function digitsThenColon(input: InputStream): boolean {
  let offset = 0
  while (isDigit(input.peek(offset))) offset++
  return input.peek(offset) == Ch.Colon
}

function acceptLabel(input: InputStream): void {
  while (isDigit(input.next)) input.advance()
  input.advance()
  input.acceptToken(Label)
}

function acceptStatementWord(input: InputStream, word: string, vocabulary: Vocabulary): void {
  // A colon behind it settles the question and no assembler disagrees.
  if (input.next == Ch.Colon) {
    input.advance()
    if (input.next == Ch.Colon) input.advance()
    return input.acceptToken(Label)
  }

  const lower = word.toLowerCase()

  if (lower.charCodeAt(0) == Ch.Dot) {
    const dots = vocabulary.dotDirectives
    const directive = dots != null && (dots.has(lower) || lower.startsWith(".cfi_"))
    return input.acceptToken(directive ? DirectiveName : Label)
  }

  if (vocabulary.directives.has(lower)) return input.acceptToken(DirectiveName)

  // Nothing behind it but a directive that needs a name in front: the word is
  // that name.
  if (definitionFollows(input, vocabulary)) return input.acceptToken(Label)

  // `rep movsb` is one instruction, so the prefix takes the mnemonic behind it.
  if (vocabulary.prefixes.has(lower)) {
    const offset = skipSpace(input, 0)
    const next = peekWord(input, offset)
    if (offset > 0 && next && !vocabulary.registers.has(next.toLowerCase())) {
      for (let i = 0; i < offset + next.length; i++) input.advance()
    }
  }

  input.acceptToken(Mnemonic)
}

/**
 * The IBM assemblers ask a symbol about itself with a letter and an apostrophe
 * that never closes: `L'TBL` is the length of `TBL`, and `T'`, `S'`, `I'`, `K'`,
 * `N'`, `D'` and `O'` ask the other questions. Left to the character literal
 * rule, that apostrophe opens a literal that runs to the end of the line and
 * takes the rest of the statement with it.
 */
const ATTRIBUTE_LETTERS = wordSet("l t s i k n d o")

function acceptOperandWord(input: InputStream, word: string, vocabulary: Vocabulary): void {
  const lower = word.toLowerCase()

  if (
    input.next == Ch.Apostrophe &&
    ATTRIBUTE_LETTERS.has(lower) &&
    isWordStart(input.peek(1))
  ) {
    input.advance()
    scanWord(input)
    return input.acceptToken(Identifier)
  }

  if (vocabulary.sizeKeywords.has(lower)) return input.acceptToken(SizeKeyword)
  if (vocabulary.lineEndKeywords?.has(lower) && endsTheStatement(input)) {
    return input.acceptToken(SizeKeyword)
  }
  let register = strip(lower)
  if (vocabulary.registerSuffix) register = register.replace(vocabulary.registerSuffix, "")
  if (!vocabulary.dollarRegisters && vocabulary.registers.has(register)) {
    return input.acceptToken(Register)
  }
  if (vocabulary.operandDirectives.has(lower)) return input.acceptToken(OperandDirective)
  input.acceptToken(Identifier)
}

/** A register prefix is decoration; `%eax`, `$t0` and `eax` are one register. */
function strip(word: string): string {
  const first = word.charCodeAt(0)
  return first == Ch.Percent || first == Ch.Dollar ? word.slice(1) : word
}

function definitionFollows(input: InputStream, vocabulary: Vocabulary): boolean {
  let offset = skipSpace(input, 0)

  // `message_len = $ - message` declares as surely as `equ` does.
  if (input.peek(offset) == Ch.Equals) return input.peek(offset + 1) != Ch.Equals

  const word = peekWord(input, offset)
  if (!vocabulary.definitionDirectives.has(word.toLowerCase())) return false
  if (!vocabulary.qualifiesAnOperand.has(word.toLowerCase())) return true

  // `mov byte ptr [x], 1` in MASM and `mov byte [x], 1` in NASM both qualify
  // an operand, so the word in front is a mnemonic.
  offset = skipSpace(input, offset + word.length)
  if (input.peek(offset) == Ch.BracketL) return false
  return peekWord(input, offset).toLowerCase() != "ptr"
}

/** Whether only space and a comment stand between the cursor and the line's end. */
function endsTheStatement(input: InputStream): boolean {
  const offset = skipSpace(input, 0)
  const opensABlockComment = input.peek(offset) == Ch.Slash && input.peek(offset + 1) == Ch.Star
  return endsTheLine(input.peek(offset)) || opensAComment(input, offset) || opensABlockComment
}

function skipSpace(input: InputStream, offset: number): number {
  while (isSpace(input.peek(offset))) offset++
  return offset
}

function peekWord(input: InputStream, offset: number): string {
  if (!isWordStart(input.peek(offset))) return ""

  let word = ""
  while (isWordChar(input.peek(offset))) {
    word += String.fromCharCode(input.peek(offset))
    offset++
  }
  return word
}


// bass and armips brace a run of lines, `scope AA {` and `if cond {`, where
// A backtick opens a quote, and what closes it depends on who is reading. An
// assembler closes it with another backtick and never crosses a line. m4
// closes it with an apostrophe, counts the pairs on the way, and thinks
// nothing of running over twenty lines: `ifdef(`OPERATION_addlsh2_n',`` opens a
// block of assembly that ends in `')` further down, and GNU MP's `.asm` files
// are written that way from top to bottom.
//
// So the quote is read as m4's when an apostrophe closes it and as the
// assembler's otherwise, and an unbalanced one ends at its line rather than
// taking the rest of the file with it.
export const rawString = new ExternalTokenizer((input: InputStream) => {
  if (input.next != Ch.Backtick) return

  const end = quoteEnd(input)
  for (let i = 0; i < end; i++) input.advance()
  input.acceptToken(RawString)
})

/// How far a quote may be looked ahead for its close. The whole file would be
/// the honest answer and a quadratic one, since a file that leaves a backtick
/// unbalanced usually leaves several.
const quoteReach = 65536

/// How far the quote opening at the cursor runs. m4's balanced apostrophe wins
/// where there is one, the assembler's closing backtick on the same line comes
/// next, and a quote that neither closes ends where its line does.
function quoteEnd(input: InputStream): number {
  let depth = 0
  let lineEnd = -1
  let sameLineBacktick = -1
  for (let ahead = 0; ; ahead++) {
    const ch = input.peek(ahead)
    if (ch == Ch.EOF || ahead > quoteReach) {
      return sameLineBacktick > 0 ? sameLineBacktick : lineEnd < 0 ? ahead : lineEnd
    }
    if (lineEnd < 0 && endsTheLine(ch)) lineEnd = ahead
    if (ch == Ch.Backslash && input.peek(ahead + 1) != Ch.EOF) {
      ahead++
      continue
    }
    if (ch == Ch.Backtick) {
      depth++
      if (depth == 2 && lineEnd < 0 && sameLineBacktick < 0) sameLineBacktick = ahead + 1
    } else if (ch == Ch.Apostrophe && !--depth) {
      return ahead + 1
    }
  }
}

// every other assembler's brace holds operands: a register list to ARM, a mask
// to AVX. The two are the same character and only what follows it says which.
// A brace that ends its own line opens the block, because a list has its
// contents behind it and a block has them underneath.
export const braces = new ExternalTokenizer((input: InputStream, stack: Stack) => {
  if (input.next != Ch.BraceL) return
  input.advance()
  input.acceptToken(opensABlock(input) ? BlockOpen : BraceOpen)
})

function opensABlock(input: InputStream): boolean {
  let ahead = 0
  while (input.peek(ahead) == Ch.Space || input.peek(ahead) == Ch.Tab) ahead++
  if (opensAComment(input, ahead)) {
    while (!endsTheLine(input.peek(ahead))) ahead++
  }
  return endsTheLine(input.peek(ahead))
}

function endsTheLine(ch: number): boolean {
  return ch == Ch.Newline || ch == Ch.Return || ch == Ch.EOF
}

function opensAComment(input: InputStream, at: number): boolean {
  const ch = input.peek(at)
  if (ch == Ch.Semicolon) return true
  return ch == Ch.Slash && input.peek(at + 1) == Ch.Slash
}
