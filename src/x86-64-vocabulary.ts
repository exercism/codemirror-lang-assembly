import {Vocabulary, numbered, wordSet} from "./vocabulary.js"

/** The data directives, which NASM also accepts after `times` and `at`. */
export const DATA_DIRECTIVES = wordSet(`
  db dw dd dq dt do dy dz
  resb resw resd resq rest reso resy resz
`)

/** NASM's own directives, written without a `%` in front. */
export const DIRECTIVES = wordSet(`
  ${[...DATA_DIRECTIVES].join(" ")}
  equ times incbin
  section segment global extern common static required
  default bits use16 use32 use64 cpu float org absolute
  align alignb sectalign
  struc endstruc istruc at iend
`)

/** The section names that a Linux program uses. */
export const SECTIONS = wordSet(`.text .data .bss .rodata .note.GNU-stack`)

/** NASM's preprocessor directives. */
export const PREPROCESSOR = wordSet(`
  %define %xdefine %idefine %ixdefine %undef %defstr %deftok %defalias
  %assign %iassign %strcat %strlen %substr
  %macro %imacro %endmacro %unmacro %rotate %exitmacro
  %rep %endrep %exitrep
  %if %ifn %elif %elifn %else %endif
  %ifdef %ifndef %elifdef %elifndef
  %ifidn %ifidni %ifnidn %ifnidni %elifidn %elifidni
  %ifmacro %ifnmacro %ifnum %ifstr %ifid %iftoken %ifempty %ifenv %ifctx
  %include %pathsearch %depend %use
  %push %pop %repl %arg %stacksize %local
  %error %warning %fatal %line %pragma %clear
`)

export const REGISTERS = wordSet(`
  rax rbx rcx rdx rsi rdi rbp rsp ${numbered("r", 8, 15)} rip
  eax ebx ecx edx esi edi ebp esp ${numbered("r", 8, 15).replace(/(\d+)/g, "$1d")} eip
  ax bx cx dx si di bp sp ${numbered("r", 8, 15).replace(/(\d+)/g, "$1w")} ip
  al ah bl bh cl ch dl dh sil dil spl bpl
  ${numbered("r", 8, 15).replace(/(\d+)/g, "$1b")}
  ${numbered("r", 8, 15).replace(/(\d+)/g, "$1l")}
  cs ds es fs gs ss
  ${numbered("cr dr", 0, 15)}
  st ${numbered("st mm", 0, 7)}
  ${numbered("xmm ymm zmm", 0, 31)}
  ${numbered("k tmm", 0, 7)} ${numbered("bnd", 0, 3)}
`)

/** The words NASM writes in front of an operand to qualify it. */
export const SIZE_KEYWORDS = wordSet(`
  byte word dword qword tword oword yword zword
  rel abs strict near far short wrt seg nosplit
`)

export const PREFIXES = wordSet(`
  rep repe repz repne repnz lock xacquire xrelease bnd notrack
`)

export const x86Vocabulary: Vocabulary = {
  directives: DIRECTIVES,
  dotDirectives: null,
  definitionDirectives: wordSet(`${[...DATA_DIRECTIVES].join(" ")} equ times istruc incbin`),
  qualifiesAnOperand: new Set(),
  sizeKeywords: SIZE_KEYWORDS,
  registers: REGISTERS,
  operandDirectives: wordSet(`${[...DATA_DIRECTIVES].join(" ")} times`),
  prefixes: PREFIXES,
  nasmMacros: true
}
