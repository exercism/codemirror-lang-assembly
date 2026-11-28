import {test} from "node:test"
import assert from "node:assert"
import {EditorState} from "@codemirror/state"
import {CompletionContext, type CompletionResult} from "@codemirror/autocomplete"
import {ensureSyntaxTree, foldable, getIndentation, indentUnit} from "@codemirror/language"
import {highlightTree, tagHighlighter, tags as t} from "@lezer/highlight"
import {x86_64Assembly, x86_64AssemblyLanguage, x86_64Completion} from "../dist/index.js"

// The parser only works for a short time in EditorState.create, so under load
// a test could see half a tree. The helper finishes the parse first.
function stateOf(doc: string): EditorState {
  const s = EditorState.create({doc, extensions: [x86_64Assembly(), indentUnit.of("    ")]})
  ensureSyntaxTree(s, doc.length, 5000)
  return s.update({}).state
}

// `|` marks the cursor.
function complete(doc: string, explicit = false): string[] {
  const pos = doc.indexOf("|")
  const s = stateOf(doc.slice(0, pos) + doc.slice(pos + 1))
  const result = x86_64Completion(new CompletionContext(s, pos, explicit)) as CompletionResult | null
  return result ? result.options.map((o) => o.label) : []
}

const program = `section .data
msg: db "hi", 0
msg_len: equ $ - msg
%define SIZE 8

%macro clamp 2
    cmp %1, %2
    jle %%done
%%done:
%endmacro

section .text
global first
first:
    mov rcx, 3
.loop:
    dec rcx
    jnz .loop
    ret

second:
    ret
`

test("a statement offers mnemonics, directives, macros and snippets", () => {
  const options = complete(program.replace("    dec rcx", "    mo|"))
  for (const label of ["mov", "movzx", "cmovne", "section", "global", "clamp", "function", "loop"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("rax"), "offered a register as a statement")
})

test("an operand offers registers, size keywords and declared names", () => {
  const options = complete(program.replace("    dec rcx", "    mov rax, m|"))
  for (const label of ["rax", "r12d", "xmm0", "qword", "msg", "msg_len", "SIZE", "first", "second"]) {
    assert.ok(options.includes(label), `missing ${label}`)
  }
  assert.ok(!options.includes("mov"), "offered a mnemonic as an operand")
  assert.ok(!options.includes("clamp"), "offered a macro as an operand")
})

test("a local label is offered only under the label it belongs to", () => {
  assert.ok(complete(program.replace("    dec rcx", "    jmp .|")).includes(".loop"))
  assert.ok(!complete(program.replace("second:\n    ret", "second:\n    jmp .|")).includes(".loop"))
})

test("a macro's own labels are offered only inside it", () => {
  assert.ok(complete(program.replace("    jle %%done", "    jmp %%|")).includes("%%done"))
  assert.ok(!complete(program.replace("    dec rcx", "    jmp %%|")).includes("%%done"))
})

test("a structure gives its fields and its size", () => {
  const doc = "struc point\n    .x: resd 1\nendstruc\n    mov eax, [rdi + p|]\n"
  const options = complete(doc)
  assert.ok(options.includes("point.x"))
  assert.ok(options.includes("point_size"))
})

test("after section, the section names are offered", () => {
  assert.deepStrictEqual(complete("section .|").slice(0, 4), [".text", ".data", ".bss", ".rodata"])
})

test("after a prefix, mnemonics are offered", () => {
  assert.ok(complete("    rep mo|").includes("movsb"))
})

test("after a %, the preprocessor words are offered", () => {
  const options = complete("%de|")
  assert.ok(options.includes("%define"))
  assert.ok(!options.includes("mov"))
})

test("nothing is offered in comments, strings or a new name", () => {
  assert.deepStrictEqual(complete("    mov rax, 1 ; mo|"), [])
  assert.deepStrictEqual(complete('msg: db "mo|"'), [])
  assert.deepStrictEqual(complete("%define SI|"), [])
  assert.deepStrictEqual(complete("%macro cl|"), [])
})

test("a macro body and a function body fold", () => {
  const s = stateOf(program)
  const macro = s.doc.line(6)
  const range = foldable(s, macro.from, macro.to)
  assert.ok(range, "the macro does not fold")
  assert.strictEqual(s.doc.lineAt(range!.to).text, "%%done:")

  const first = s.doc.line(14)
  assert.strictEqual(first.text, "first:")
  const body = foldable(s, first.from, first.to)
  assert.ok(body, "the function does not fold")
  assert.strictEqual(s.doc.lineAt(body!.to).text, "    ret")
  assert.strictEqual(s.doc.lineAt(body!.to).number, 19)
})

function indentAfter(doc: string): number | null {
  const s = stateOf(doc + "\n")
  return getIndentation(s, s.doc.length)
}

test("instructions indent under a label, and labels stay at the margin", () => {
  assert.strictEqual(indentAfter("section .text"), 0)
  assert.strictEqual(indentAfter("main:"), 4)
  assert.strictEqual(indentAfter("main:\n    mov rax, 1"), 4)
  assert.strictEqual(indentAfter("%macro m 1"), 4)
  const s = stateOf("main:\n    mov rax, 1\n.done:")
  assert.strictEqual(getIndentation(s, s.doc.line(3).from), 0)
  const m = stateOf("%macro m 1\n    nop\n%endmacro")
  assert.strictEqual(getIndentation(m, m.doc.line(3).from), 0)
})

const probe = tagHighlighter([
  {tag: t.keyword, class: "keyword"},
  {tag: t.meta, class: "meta"},
  {tag: t.macroName, class: "macroName"},
  {tag: t.definition(t.labelName), class: "label"},
  {tag: t.special(t.variableName), class: "register"},
  {tag: t.local(t.variableName), class: "parameter"},
  {tag: t.variableName, class: "variableName"},
  {tag: t.typeName, class: "size"},
  {tag: t.number, class: "number"},
  {tag: t.string, class: "string"},
  {tag: t.lineComment, class: "comment"}
])

function classOf(code: string, text: string): string {
  const tree = x86_64AssemblyLanguage.parser.parse(code)
  let found = ""
  highlightTree(tree, probe, (from, to, classes) => {
    if (!found && code.slice(from, to) == text) found = classes
  })
  return found
}

test("NASM is highlighted by what each word is", () => {
  assert.strictEqual(classOf("    mov qword [rbp - 8], rdi\n", "mov"), "keyword")
  assert.strictEqual(classOf("    mov qword [rbp - 8], rdi\n", "qword"), "size")
  assert.strictEqual(classOf("    mov qword [rbp - 8], rdi\n", "rdi"), "register")
  assert.strictEqual(classOf("    loop .zero\n", "loop"), "keyword")
  assert.strictEqual(classOf("x times 4 db 0\n", "db"), "meta")
  assert.strictEqual(classOf("    cmp %1, 0\n", "%1"), "parameter")
  assert.strictEqual(classOf("%%done:\n", "%%done:"), "label")
  assert.strictEqual(classOf("    mov eax, a\n", "a"), "variableName")
})
