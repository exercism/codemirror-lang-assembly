import {LanguageSupport} from "@codemirror/language"
import {snippetCompletion as snip} from "@codemirror/autocomplete"
import {assemblyLanguage} from "./assembly.js"
import {assemblyCompletionSource} from "./complete.js"
import {assemblyLayout} from "./layout.js"
import {MNEMONICS} from "./mips-mnemonics.js"
import {DIRECTIVES, WRITTEN_REGISTERS} from "./mips-vocabulary.js"

/// The assembly language with the `mips` dialect, which reads MIPS32 as the
/// MARS simulator assembles it.
export const mipsAssemblyLanguage = assemblyLanguage.configure({dialect: "mips"}, "mips-assembly")

/// Snippets for the common shapes of a MIPS program.
export const snippets = [
  snip(".text\n.globl ${name}\n${name}:\n\t${}\n\tjr $ra", {
    label: ".text",
    detail: "with a global function",
    type: "keyword"
  }),
  snip(".data\n${name}: .asciiz ${\"text\"}", {
    label: ".data",
    detail: "with a string",
    type: "keyword"
  }),
  snip(
    "${name}:\n\taddi $sp, $sp, -8\n\tsw $ra, 4($sp)\n\tsw $s0, 0($sp)\n\t${}\n" +
      "\tlw $s0, 0($sp)\n\tlw $ra, 4($sp)\n\taddi $sp, $sp, 8\n\tjr $ra",
    {
      label: "function",
      detail: "with a stack frame",
      type: "keyword"
    }
  ),
  snip("\tli $t0, 0\n${loop}:\n\tbge $t0, ${count}, ${done}\n\t${}\n\taddi $t0, $t0, 1\n\tj ${loop}\n${done}:", {
    label: "loop",
    detail: "counting up $t0",
    type: "keyword"
  }),
  snip("\tbne ${$t0}, ${$t1}, ${else}\n\t${}\n\tj ${done}\n${else}:\n\t\n${done}:", {
    label: "if",
    detail: "branch on equal and else",
    type: "keyword"
  }),
  snip("\tli $v0, 4\n\tla $a0, ${msg}\n\tsyscall", {
    label: "print_string",
    detail: "syscall 4",
    type: "keyword"
  }),
  snip("\tli $v0, 1\n\tmove $a0, ${$t0}\n\tsyscall", {
    label: "print_int",
    detail: "syscall 1",
    type: "keyword"
  }),
  snip("\tli $v0, 5\n\tsyscall\n\tmove ${$t0}, $v0", {
    label: "read_int",
    detail: "syscall 5",
    type: "keyword"
  }),
  snip("\tli $v0, 10\n\tsyscall", {
    label: "exit",
    detail: "syscall 10",
    type: "keyword"
  }),
  snip(".macro ${name}(%${arg})\n\t${}\n.end_macro", {
    label: ".macro",
    detail: "block",
    type: "keyword"
  })
]

/// Completion for MIPS32 as MARS assembles it. Where a statement starts it
/// offers the instructions and pseudo-instructions, the directives, the
/// macros declared in the file and the snippets. In an operand it offers the
/// registers, and the labels and `.eqv` constants declared in the file. After
/// `%` inside a macro, it offers the macro's parameters.
export const mipsCompletion = assemblyCompletionSource({
  mnemonics: MNEMONICS,
  directives: DIRECTIVES,
  registers: WRITTEN_REGISTERS,
  snippets,
  labels: "gas"
})

/// Folding and indentation for MARS macros, and for a function's body under
/// its label.
export const mipsLayout = assemblyLayout({
  blocks: [{open: /^\.macro$/, close: /^\.end_macro$/}],
  sectionBreaks: /^\.(text|data|ktext|kdata|globl|extern|eqv|include)$/,
  labels: "gas",
  lineComments: ["#"]
})

/// MIPS32 assembly support for MARS, as used on Exercism's MIPS Assembly
/// track.
export function mipsAssembly() {
  return new LanguageSupport(mipsAssemblyLanguage, [
    mipsAssemblyLanguage.data.of({
      autocomplete: mipsCompletion,
      commentTokens: {line: "#"},
      // Typing the colon of a label or the end of a macro moves it back to the
      // margin of its block.
      indentOnInput: /^\s*(\.end_macro|[\w$.]+:)$/i
    }),
    mipsLayout
  ])
}
