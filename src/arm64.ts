import {LanguageSupport} from "@codemirror/language"
import {snippetCompletion as snip} from "@codemirror/autocomplete"
import {assemblyLanguage} from "./assembly.js"
import {assemblyCompletionSource} from "./complete.js"
import {assemblyLayout} from "./layout.js"
import {MNEMONICS} from "./arm64-mnemonics.js"
import {CONDITIONS, DIRECTIVES, REGISTERS, RELOCATIONS, SECTIONS, SHIFTS} from "./arm64-vocabulary.js"

/// The assembly language with the `arm64` dialect, which reads the GNU
/// assembler as written for AArch64.
export const arm64AssemblyLanguage = assemblyLanguage.configure({dialect: "arm64"}, "arm64-assembly")

/// Snippets for the common shapes of an AArch64 program.
export const snippets = [
  snip(".text\n.globl ${name}\n${name}:\n\t${}\n\tret", {
    label: ".text",
    detail: "with a global function",
    type: "keyword"
  }),
  snip(".data\n${name}: .asciz ${\"text\"}\n.equ ${name}_len, . - ${name}", {
    label: ".data",
    detail: "with a string",
    type: "keyword"
  }),
  snip(".bss\n${name}: .skip ${64}", {
    label: ".bss",
    detail: "with a buffer",
    type: "keyword"
  }),
  snip("${name}:\n\tstp x29, x30, [sp, #-16]!\n\tmov x29, sp\n\t${}\n\tldp x29, x30, [sp], #16\n\tret", {
    label: "function",
    detail: "with prologue and epilogue",
    type: "keyword"
  }),
  snip("\tmov x9, #${count}\n1:\n\t${}\n\tsubs x9, x9, #1\n\tb.ne 1b", {
    label: "loop",
    detail: "counting down x9",
    type: "keyword"
  }),
  snip("\tcmp ${x0}, #${0}\n\tb.${eq} ${label}", {
    label: "cmp",
    detail: "and branch",
    type: "keyword"
  }),
  snip("\tcbz ${x0}, ${label}", {
    label: "cbz",
    detail: "branch if zero",
    type: "keyword"
  }),
  snip("\tadrp ${x0}, ${label}\n\tadd ${x0}, ${x0}, :lo12:${label}", {
    label: "adrp",
    detail: "load an address",
    type: "keyword"
  }),
  snip(".macro ${name} ${arg}\n\t${}\n.endm", {
    label: ".macro",
    detail: "block",
    type: "keyword"
  })
]

/// Completion for AArch64 in GNU assembler syntax. Where a statement starts it
/// offers the AArch64 mnemonics, the GNU assembler's directives, the macros
/// declared in the file and the snippets. In an operand it offers the
/// registers, shifts, condition codes, and the labels, `.equ` constants and
/// `.req` aliases declared in the file. A numeric label `1:` is offered as `1b`
/// below it and `1f` above it.
export const arm64Completion = assemblyCompletionSource({
  mnemonics: MNEMONICS,
  directives: DIRECTIVES,
  registers: REGISTERS,
  sizeKeywords: [...SHIFTS, ...CONDITIONS],
  sections: SECTIONS,
  relocations: RELOCATIONS,
  snippets,
  labels: "gas"
})

/// Folding and indentation for the GNU assembler's blocks, and for a
/// function's body under its label.
export const arm64Layout = assemblyLayout({
  blocks: [
    {open: /^\.macro$/, close: /^\.endm$/},
    {open: /^\.(rept|irpc?)$/, close: /^\.endr$/},
    {open: /^\.if/, close: /^\.endif$/}
  ],
  sectionBreaks: /^\.(section|text|data|bss|pushsection|popsection|globl|global|extern|type|size|equ|set)$/,
  labels: "gas",
  lineComments: ["//", "/*", ";"]
})

/// AArch64 assembly support for the GNU assembler, as used on Exercism's
/// ARM64 Assembly track.
export function arm64Assembly() {
  return new LanguageSupport(arm64AssemblyLanguage, [
    arm64AssemblyLanguage.data.of({
      autocomplete: arm64Completion,
      commentTokens: {line: "//", block: {open: "/*", close: "*/"}},
      // Typing the colon of a label or the end of a block moves it back to
      // the margin of its block.
      indentOnInput: /^\s*(\.endm|\.endr|\.endif|[\w$.\\@]+:)$/i
    }),
    arm64Layout
  ])
}
